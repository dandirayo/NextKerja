/**
 * NextKerja - Offline Multi-Format CV Upload (.PDF/.DOCX/.TXT) & Section-Aware Auto-Fill
 * Loaded as classic <script defer> before app.js for offline file:// compatibility.
 */

/**
 * 14D. CLIENT-SIDE MULTI-FORMAT CV UPLOAD (PDF/DOCX/TXT) & FULL AUTO-FILL
 */
let pendingUploadedCvData = null;

function resetCvUploadUi(mode = "add") {
  if (pendingUploadedCvData && pendingUploadedCvData.mode === mode) {
    pendingUploadedCvData = null;
  }
  if (mode === "add") {
    const fileInput = document.getElementById("cvUploadFileInput");
    const chip = document.getElementById("cvUploadedFileChip");
    const pillsBox = document.getElementById("cvParseExtractedPills");
    const rawBox = document.getElementById("rawCvParseText");
    if (fileInput) fileInput.value = "";
    if (chip) chip.style.display = "none";
    if (pillsBox) {
      pillsBox.innerHTML = "";
      pillsBox.style.display = "none";
    }
    if (rawBox) rawBox.value = "";
  } else if (mode === "apply") {
    const fileInput = document.getElementById("applyCvFileInput");
    const statusText = document.getElementById("applyCvStatusText");
    if (fileInput) fileInput.value = "";
    if (statusText) {
      statusText.textContent = "Unggah file CV Anda agar formulir di bawah terisi otomatis";
      statusText.style.color = "var(--text-muted)";
    }
  }
}

function flashInputHighlight(el) {
  if (!el) return;
  el.classList.remove("autofill-flash");
  void el.offsetWidth;
  el.classList.add("autofill-flash");
  setTimeout(() => el.classList.remove("autofill-flash"), 1700);
}

function setSelectOrAppendOption(selectEl, targetValue) {
  if (!selectEl || !targetValue) return false;
  const normalizedTarget = targetValue.trim().toLowerCase();
  for (const opt of selectEl.options) {
    if (opt.value.toLowerCase() === normalizedTarget || opt.value.toLowerCase().includes(normalizedTarget)) {
      selectEl.value = opt.value;
      return true;
    }
  }
  const newOpt = document.createElement("option");
  newOpt.value = targetValue.trim();
  newOpt.textContent = targetValue.trim();
  selectEl.appendChild(newOpt);
  selectEl.value = newOpt.value;
  return true;
}

/** Decode XML entities inside extracted DOCX XML */
function decodeXmlEntities(str) {
  return String(str || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

/** Browser-native fallback to read word/document.xml from DOCX ZIP buffer */
async function extractDocxXmlFallback(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);
  let offset = 0;

  while (offset + 30 < bytes.length) {
    if (view.getUint32(offset, true) !== 0x04034b50) {
      offset++;
      continue;
    }
    const method = view.getUint16(offset + 8, true);
    const compSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const dataStart = offset + 30 + nameLen + extraLen;
    const fileName = new TextDecoder().decode(bytes.subarray(offset + 30, offset + 30 + nameLen));

    if (fileName === "word/document.xml" && compSize > 0 && dataStart + compSize <= bytes.length) {
      const compSlice = bytes.subarray(dataStart, dataStart + compSize);
      let xmlBytes;
      if (method === 0) {
        xmlBytes = compSlice;
      } else if (method === 8 && typeof DecompressionStream === "function") {
        const ds = new DecompressionStream("deflate-raw");
        const writer = ds.writable.getWriter();
        writer.write(compSlice);
        writer.close();
        xmlBytes = new Uint8Array(await new Response(ds.readable).arrayBuffer());
      }
      if (xmlBytes) {
        const xmlStr = new TextDecoder("utf-8").decode(xmlBytes);
        const textWithBreaks = xmlStr
          .replace(/<w:tab\b[^>]*\/?>/gi, " | ")
          .replace(/<w:br\b[^>]*\/?>/gi, "\n")
          .replace(/<\/w:p>/gi, "\n")
          .replace(/<\/w:tr>/gi, "\n")
          .replace(/<\/w:tc>/gi, " | ")
          .replace(/<[^>]+>/g, "");
        return decodeXmlEntities(textWithBreaks).replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
      }
    }
    offset = compSize > 0 ? dataStart + compSize : offset + 1;
  }
  return "";
}

/** Browser-native fallback for reading FlateDecode PDF streams offline */
async function extractPdfTextFallback(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const latin1 = new TextDecoder("latin1").decode(bytes);
  const chunks = [];
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\n?endstream/g;
  let match;

  while ((match = streamRegex.exec(latin1)) !== null) {
    const startIdx = match.index + match[0].indexOf("\n") + 1;
    let endIdx = match.index + match[0].lastIndexOf("endstream");
    while (endIdx > startIdx && (bytes[endIdx - 1] === 10 || bytes[endIdx - 1] === 13)) {
      endIdx--;
    }
    const rawSlice = bytes.subarray(startIdx, endIdx);
    let contentText = "";

    try {
      const slicePreview = new TextDecoder("latin1").decode(rawSlice.subarray(0, Math.min(200, rawSlice.length)));
      if (!/\bBT\b|\bTj\b|\bTJ\b/.test(slicePreview) && typeof DecompressionStream === "function" && rawSlice.length > 2) {
        try {
          const ds = new DecompressionStream("deflate");
          const writer = ds.writable.getWriter();
          writer.write(rawSlice).catch(() => {});
          writer.close().catch(() => {});
          const out = await new Response(ds.readable).arrayBuffer();
          contentText = new TextDecoder("latin1").decode(out);
        } catch (_) {
          contentText = new TextDecoder("latin1").decode(rawSlice);
        }
      } else {
        contentText = new TextDecoder("latin1").decode(rawSlice);
      }
    } catch (_) {
      continue;
    }

    if (!contentText.includes("Tj") && !contentText.includes("TJ") && !contentText.includes("BT")) continue;
    const textMatches = contentText.match(/\((?:\\.|[^\\)])*\)\s*(?:Tj|'|")|\[(?:[\s\S]*?)\]\s*TJ/g);
    if (textMatches) {
      const lineParts = [];
      for (const op of textMatches) {
        const innerRegex = /\(([^\\)]*(?:\\.[^\\)]*)*)\)/g;
        let partMatch;
        let segment = "";
        while ((partMatch = innerRegex.exec(op)) !== null) {
          let decoded = partMatch[1]
            .replace(/\\n/g, "\n")
            .replace(/\\r/g, " ")
            .replace(/\\t/g, " ")
            .replace(/\\\(/g, "(")
            .replace(/\\\)/g, ")")
            .replace(/\\\\/g, "\\");
          segment += decoded;
        }
        if (segment.trim()) lineParts.push(segment.trim());
      }
      if (lineParts.length > 0) chunks.push(lineParts.join("\n"));
    }
  }

  return chunks.join("\n").replace(/\s{2,}/g, " ").replace(/ \n/g, "\n").trim();
}

/** Extract clean readable text from .pdf, .docx, .rtf, or .txt/.md files */
async function extractTextFromCvFile(file) {
  const lowerName = (file.name || "").toLowerCase();
  const isText = file.type.startsWith("text/") || lowerName.endsWith(".txt") || lowerName.endsWith(".md") || lowerName.endsWith(".csv");

  if (isText) {
    return await file.text();
  }

  if (lowerName.endsWith(".rtf")) {
    const rawRtf = await file.text();
    return rawRtf
      .replace(/\\par[d]?/g, "\n")
      .replace(/\{\*?\\[^{}]+\}|\\[a-z]+-?\d*\s?/gi, "")
      .replace(/[{}]/g, "")
      .trim();
  }

  const arrayBuffer = await file.arrayBuffer();

  if (lowerName.endsWith(".docx")) {
    if (window.mammoth && typeof window.mammoth.extractRawText === "function") {
      try {
        const res = await window.mammoth.extractRawText({ arrayBuffer: arrayBuffer.slice(0) });
        if (res && res.value && res.value.trim()) return res.value.trim();
      } catch (err) {
        console.warn("Mammoth extraction fallback triggered:", err);
      }
    }
    return await extractDocxXmlFallback(arrayBuffer);
  }

  if (lowerName.endsWith(".pdf") || file.type === "application/pdf") {
    if (window.pdfjsLib && typeof window.pdfjsLib.getDocument === "function") {
      try {
        if (!window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        }
        const withTimeout = (promise, ms) => Promise.race([
          promise,
          new Promise((_, rej) => setTimeout(() => rej(new Error("PDF.js timeout")), ms))
        ]);
        let pdfDoc;
        try {
          pdfDoc = await withTimeout(
            window.pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise,
            4000
          );
        } catch (_) {
          pdfDoc = await withTimeout(
            window.pdfjsLib.getDocument({ data: arrayBuffer.slice(0), disableWorker: true }).promise,
            4000
          );
        }
        const pageTexts = [];
        for (let p = 1; p <= pdfDoc.numPages; p++) {
          const page = await pdfDoc.getPage(p);
          const content = await page.getTextContent();
          const lineGroups = [];
          for (const item of content.items) {
            if (!item.str) continue;
            const y = item.transform?.[5] || 0;
            const x = item.transform?.[4] || 0;
            const w = item.width || 0;
            let group = lineGroups.find(g => Math.abs(g.y - y) <= 3.5);
            if (!group) {
              group = { y, items: [] };
              lineGroups.push(group);
            }
            group.items.push({ x, w, str: item.str });
          }
          lineGroups.sort((a, b) => b.y - a.y);
          const pageLines = lineGroups.map(group => {
            const sorted = group.items.sort((a, b) => a.x - b.x);
            let lineStr = "";
            for (let idx = 0; idx < sorted.length; idx++) {
              const cur = sorted[idx];
              if (idx === 0) {
                lineStr = cur.str;
              } else {
                const prev = sorted[idx - 1];
                const gap = cur.x - (prev.x + prev.w);
                const needsSpace = gap > 1.8 && !lineStr.endsWith(" ") && !cur.str.startsWith(" ");
                lineStr += (needsSpace ? " " : "") + cur.str;
              }
            }
            return lineStr.replace(/\s{2,}/g, " ").trim();
          }).filter(Boolean);
          pageTexts.push(pageLines.join("\n"));
        }
        const combined = pageTexts.join("\n\n").trim();
        if (combined) return combined;
      } catch (err) {
        console.warn("PDF.js extraction fallback triggered:", err);
      }
    }
    return await extractPdfTextFallback(arrayBuffer);
  }

  // Legacy .doc binary fallback: collect printable text runs
  const decoder = new TextDecoder("latin1");
  const raw = decoder.decode(new Uint8Array(arrayBuffer));
  const printableRuns = raw.match(/[A-Za-z0-9@.,:;+\-/()\n ]{6,}/g) || [];
  return printableRuns.join("\n").trim();
}

/** Normalize Indonesian / English date strings to YYYY-MM-DD */
function parseFlexibleBirthDate(rawStr) {
  if (!rawStr) return "";
  const cleaned = rawStr.trim();

  const isoMatch = cleaned.match(/\b(19[5-9]\d|200[0-8])[-\/](0?[1-9]|1[0-2])[-\/](0?[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
  }

  const dmyMatch = cleaned.match(/\b(0?[1-9]|[12]\d|3[01])[-\/.](0?[1-9]|1[0-2])[-\/.](19[5-9]\d|200[0-8])\b/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, "0")}-${dmyMatch[1].padStart(2, "0")}`;
  }

  const monthMap = {
    januari: "01", january: "01", jan: "01",
    februari: "02", february: "02", feb: "02",
    maret: "03", march: "03", mar: "03",
    april: "04", apr: "04",
    mei: "05", may: "05",
    juni: "06", june: "06", jun: "06",
    juli: "07", july: "07", jul: "07",
    agustus: "08", august: "08", aug: "08", agu: "08", agst: "08",
    september: "09", sep: "09", sept: "09",
    oktober: "10", october: "10", oct: "10", okt: "10",
    november: "11", nov: "11", nop: "11",
    desember: "12", december: "12", dec: "12", des: "12"
  };

  const textDateMatch = cleaned.match(/\b(0?[1-9]|[12]\d|3[01])\s+([A-Za-z]+),?\s+(19[5-9]\d|200[0-8])\b/i);
  if (textDateMatch && monthMap[textDateMatch[2].toLowerCase()]) {
    return `${textDateMatch[3]}-${monthMap[textDateMatch[2].toLowerCase()]}-${textDateMatch[1].padStart(2, "0")}`;
  }

  const monthFirstMatch = cleaned.match(/\b([A-Za-z]+)\s+(0?[1-9]|[12]\d|3[01]),?\s+(19[5-9]\d|200[0-8])\b/i);
  if (monthFirstMatch && monthMap[monthFirstMatch[1].toLowerCase()]) {
    return `${monthFirstMatch[3]}-${monthMap[monthFirstMatch[1].toLowerCase()]}-${monthFirstMatch[2].padStart(2, "0")}`;
  }

  return "";
}

/** Helper: convert ALL-CAPS person names to clean Title Case while preserving mixed-case names */
function normalizePersonNameCase(rawName) {
  const cleaned = String(rawName || "").replace(/\s{2,}/g, " ").trim();
  if (!cleaned) return "";
  const letters = cleaned.replace(/[^A-Za-z\u00C0-\u024F]/g, "");
  if (letters.length >= 3 && letters === letters.toUpperCase()) {
    return cleaned
      .toLowerCase()
      .replace(/(^|[\s\-'.])([a-z\u00E0-\u00FF])/g, (_, sep, ch) => sep + ch.toUpperCase());
  }
  return cleaned;
}

/** Helper: parse month name (EN/ID) to 0-based month index (0..11), or -1 if unknown */
function parseCvMonthIndex(token) {
  if (!token) return -1;
  const key = token.toLowerCase().replace(/\.$/, "");
  const map = {
    jan: 0, januari: 0, january: 0,
    feb: 1, februari: 1, february: 1,
    mar: 2, maret: 2, march: 2,
    apr: 3, april: 3,
    may: 4, mei: 4,
    jun: 5, juni: 5, june: 5,
    jul: 6, juli: 6, july: 6,
    aug: 7, agt: 7, agu: 7, agst: 7, agustus: 7, august: 7,
    sep: 8, sept: 8, september: 8,
    oct: 9, okt: 9, oktober: 9, october: 9,
    nov: 10, nop: 10, november: 10,
    dec: 11, des: 11, desember: 11, december: 11
  };
  return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : -1;
}

/** Helper: extract Month-Year and Year-Year date ranges from a block of CV text */
function extractCvDateRanges(text) {
  const ranges = [];
  if (!text) return ranges;
  const now = new Date();
  const nowMonthIdx = now.getFullYear() * 12 + now.getMonth();
  const monthPat = "(?:Jan(?:uari|uary)?|Feb(?:ruari|ruary)?|Mar(?:et|ch)?|Apr(?:il)?|May|Mei|Jun(?:i|e)?|Jul(?:i|y)?|Aug(?:ust)?|Ag(?:t|u|st|ustus)|Sep(?:t|tember)?|Oct(?:ober)?|Okt(?:ober)?|Nov(?:ember)?|Nop|Dec(?:ember)?|Des(?:ember)?)\\.?";
  const sepPat = "\\s*(?:-|–|—|to|s\\/d|sampai|hingga)\\s*";
  const presentPat = "(?:Present|Sekarang|Now|Current|Saat\\s*ini|Ongoing|Active)";

  // 1. Month YYYY - Month YYYY | Present
  const monthYearRegex = new RegExp(
    `\\b(${monthPat})\\s+(19[89]\\d|20[0-3]\\d)${sepPat}(?:(${monthPat})\\s+(19[89]\\d|20[0-3]\\d)|(${presentPat}))\\b`,
    "gi"
  );
  const consumedSpans = [];
  for (const m of text.matchAll(monthYearRegex)) {
    const sM = parseCvMonthIndex(m[1]);
    const sY = parseInt(m[2], 10);
    const isPresent = Boolean(m[5]);
    const eM = isPresent ? now.getMonth() : parseCvMonthIndex(m[3]);
    const eY = isPresent ? now.getFullYear() : parseInt(m[4], 10);
    if (sM >= 0 && eM >= 0) {
      const startIdx = sY * 12 + sM;
      const endIdx = Math.min(nowMonthIdx, eY * 12 + eM);
      if (endIdx >= startIdx) {
        ranges.push({ startIdx, endIdx, startYear: sY, endYear: eY, isPresent, raw: m[0].trim() });
        consumedSpans.push([m.index, m.index + m[0].length]);
      }
    }
  }

  // 2. Plain YYYY - YYYY | Present (skipping spans already captured by Month YYYY)
  const yearOnlyRegex = new RegExp(
    `\\b(19[89]\\d|20[0-3]\\d)${sepPat}(19[89]\\d|20[0-3]\\d|${presentPat})\\b`,
    "gi"
  );
  for (const m of text.matchAll(yearOnlyRegex)) {
    const overlaps = consumedSpans.some(([a, b]) => m.index >= a && m.index < b);
    if (overlaps) continue;
    const sY = parseInt(m[1], 10);
    const isPresent = !/^\d{4}$/.test(m[2]);
    const eY = isPresent ? now.getFullYear() : parseInt(m[2], 10);
    const startIdx = sY * 12;
    const endIdx = isPresent ? nowMonthIdx : (eY * 12 + 11);
    if (endIdx >= startIdx) {
      ranges.push({ startIdx, endIdx, startYear: sY, endYear: eY, isPresent, raw: m[0].trim() });
    }
  }
  return ranges;
}

/** Helper: merge overlapping month intervals and compute total unique work duration */
function computeUniqueExperienceFromRanges(ranges) {
  if (!Array.isArray(ranges) || ranges.length === 0) return { totalMonths: 0, years: undefined };
  const sorted = ranges
    .map(r => [r.startIdx, r.endIdx])
    .sort((a, b) => a[0] - b[0]);
  const merged = [sorted[0].slice()];
  for (let i = 1; i < sorted.length; i++) {
    const [s, e] = sorted[i];
    const last = merged[merged.length - 1];
    if (s <= last[1] + 1) {
      last[1] = Math.max(last[1], e);
    } else {
      merged.push([s, e]);
    }
  }
  const totalMonths = merged.reduce((sum, [s, e]) => sum + Math.max(1, (e - s) + 1), 0);
  const years = totalMonths >= 6 ? Math.min(40, Math.max(1, Math.round(totalMonths / 12))) : 0;
  return { totalMonths, years };
}

/** Helper: split normalized CV text into logical sections for accurate field scoping */
function splitCvIntoSections(normalized) {
  const sections = {
    header: [],
    summary: [],
    education: [],
    experience: [],
    courses: [],
    skills: [],
    languages: [],
    projects: []
  };

  const sectionMatchers = [
    { key: "summary", re: /^(?:professional\s*summary|executive\s*summary|career\s*summary|ringkasan\s*profesional|ringkasan|tentang\s*saya|profil\s*singkat|profile|summary|about\s*me|objective|career\s*objective)\s*:?$/i },
    { key: "education", re: /^(?:education|educational\s*background|academic\s*background|pendidikan|riwayat\s*pendidikan)\s*:?$/i },
    { key: "experience", re: /^(?:work\s*experience|professional\s*experience|employment\s*history|experience|career\s*history|pengalaman\s*kerja|pengalaman|riwayat\s*pekerjaan|internship\s*experience)\s*:?$/i },
    { key: "courses", re: /^(?:course\s*(?:and|&)\s*skills|courses?|certifications?|licenses?\s*(?:and|&)\s*certifications?|training|kursus|sertifikasi|pelatihan)\s*:?$/i },
    { key: "skills", re: /^(?:technical\s*skills?|core\s*skills?|skills?\s*(?:and|&)\s*competencies|skills?|tools?\s*(?:and|&)\s*technolog(?:y|ies)|soft\s*skills?|keahlian|kemampuan|kompetensi)\s*:?$/i },
    { key: "languages", re: /^(?:languages?|bahasa|kemampuan\s*bahasa)\s*:?$/i },
    { key: "projects", re: /^(?:projects?|selected\s*projects?|proyek|portfolio|portofolio)\s*:?$/i }
  ];

  let current = "header";
  const lines = normalized.split("\n");
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const cleanHeading = trimmed.replace(/^[\u2022●▪▸\-–—*#]+\s*/, "").trim();
    let matchedSection = null;
    for (const sm of sectionMatchers) {
      if (sm.re.test(cleanHeading)) {
        matchedSection = sm.key;
        break;
      }
    }
    if (matchedSection) {
      current = matchedSection;
      continue;
    }
    // Inline section header with trailing content (e.g. "Technical Skills: HTML, CSS, JS" or "Soft Skills: Portfolio:")
    const inlineSkillMatch = cleanHeading.match(/^(?:technical\s*skills?|core\s*skills?|skills?|tools?\s*(?:and|&)\s*technolog(?:y|ies)|soft\s*skills?|keahlian)\s*:\s*(.+)$/i);
    if (inlineSkillMatch && !/^(?:portfolio|portofolio)\s*:?$/i.test(inlineSkillMatch[1].trim())) {
      sections.skills.push(inlineSkillMatch[1].trim());
      current = "skills";
      continue;
    }
    if (/^soft\s*skills?\s*:\s*portfolio\s*:?$/i.test(cleanHeading)) {
      current = "skills";
      continue;
    }
    sections[current].push(trimmed);
  }
  return sections;
}

/** Smart Multi-Field CV Parser Engine (Section-Aware, EN/ID/CN ATS & Creative Layouts) */
function parseCvTextToStructuredData(rawText, fileName = "") {
  const normalized = String(rawText || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\uF0B7\u2022\u25CF\u25AA\u25B8]/g, "•")
    .trim();

  const extracted = {
    name: "",
    nationality: "",
    gender: "",
    birthDate: "",
    education: "",
    educationStatus: "graduated",
    years: undefined,
    language: "",
    position: "",
    company: "",
    email: "",
    phone: "",
    summary: "",
    skills: [],
    domicile: "",
    salaryExpectation: "",
    workHistory: [],
    educationHistory: []
  };

  const sections = splitCvIntoSections(normalized);
  const headerText = sections.header.join("\n");
  const eduText = sections.education.join("\n");
  const expText = sections.experience.join("\n");
  const skillsText = sections.skills.join("\n");
  const summarySectionText = sections.summary.join("\n");

  // 1. Email (also tolerate accidental space around @ from PDF extraction)
  const emailMatch = normalized.match(/\b[A-Za-z0-9._%+-]+\s*@\s*[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/);
  if (emailMatch) extracted.email = emailMatch[0].replace(/\s+/g, "").trim();

  // 2. Phone / WhatsApp
  const phoneLabelMatch = normalized.match(/(?:WhatsApp|WA|Phone|No\.?\s*HP|Handphone|Telepon|Telp|Mobile|Kontak|Contact)\s*[:\-]\s*([+\d][\d\s.\-()]{7,20})/i);
  const phoneFallbackMatch = normalized.match(/(?:\+62|62|08)[\d\s.\-()]{7,18}/);
  const rawPhone = phoneLabelMatch ? phoneLabelMatch[1] : (phoneFallbackMatch ? phoneFallbackMatch[0] : "");
  if (rawPhone) {
    extracted.phone = rawPhone.split(/[\n\r|•]/)[0].replace(/\s{2,}/g, " ").trim();
  }

  // 3. Name
  const skipHeaderPattern = /^(curriculum vitae|resume|cv|daftar riwayat hidup|biodata|profile|profil|portofolio|portfolio)$/i;
  let nameLineIndex = -1;
  const namePrefixMatch = normalized.match(/(?:Nama\s*Lengkap|Full\s*Name|Candidate\s*Name|Nama|Name)\s*[:\-]\s*([^\n\r|•]+)/i);
  if (namePrefixMatch) {
    extracted.name = normalizePersonNameCase(namePrefixMatch[1]);
  } else {
    const headerLines = sections.header.length > 0 ? sections.header : normalized.split("\n").map(l => l.trim()).filter(Boolean);
    for (let i = 0; i < Math.min(headerLines.length, 6); i++) {
      const l = headerLines[i];
      if (
        l.length > 2 && l.length < 60 &&
        !l.includes("@") &&
        !/http|linkedin|github|www\./i.test(l) &&
        !/^\+?\d[\d\s.\-()]{6,}/.test(l) &&
        !skipHeaderPattern.test(l) &&
        !/\d{4}/.test(l)
      ) {
        const candidateLine = l.replace(/^(curriculum vitae|resume|cv)\s*[-:]?\s*/i, "").split(/\s*[|•]\s*/)[0].trim();
        if (candidateLine && /^[A-Za-z\u00C0-\u024F\s.',\-]+$/.test(candidateLine) && candidateLine.split(/\s+/).length <= 5) {
          extracted.name = normalizePersonNameCase(candidateLine);
          nameLineIndex = i;
          break;
        }
      }
    }
  }
  if (!extracted.name && fileName) {
    const cleanBase = fileName.replace(/\.[^.]+$/, "").replace(/\b(cv|resume|lamaran|updated|latest|final)\b/gi, "").replace(/[_\-]+/g, " ").trim();
    if (cleanBase.length >= 3) {
      extracted.name = normalizePersonNameCase(cleanBase);
    }
  }

  // 4. Gender (strictly when explicitly mentioned in CV)
  const genderMatch = normalized.match(/(?:Jenis\s*Kelamin|Gender|Kelamin|Sex|性别)\s*[:\-]\s*(Perempuan|Wanita|Female|Woman|女|Laki-laki|Laki|Pria|Male|Man|男)/i)
    || normalized.match(/(?:^|[\s|,•])(Perempuan|Wanita|Laki-laki|Pria)(?=$|[\s|,•])/im);
  if (genderMatch) {
    const gToken = genderMatch[1].toLowerCase();
    extracted.gender = /^(perempuan|wanita|female|woman|女)$/.test(gToken) ? "Female" : "Male";
  }

  // 5. Birth Date / Age (strictly near explicit DOB / TTL / Age labels — no blind date scanning)
  const dobLabelMatch = normalized.match(/(?:Tanggal\s*Lahir|Tgl\.?\s*Lahir|Tempat\s*[\/,&]?\s*Tanggal\s*Lahir|TTL|Date\s*of\s*Birth|DOB|Birth\s*Date|Born|出生日期)\s*[:\-]\s*([^\n\r|]+)/i);
  if (dobLabelMatch) {
    extracted.birthDate = parseFlexibleBirthDate(dobLabelMatch[1]);
  }
  if (!extracted.birthDate) {
    const ageMatch = normalized.match(/(?:Usia|Umur|Age)\s*[:\-]\s*(\d{2})\s*(?:tahun|thn|years|yrs)?/i);
    if (ageMatch) {
      const ageNum = parseInt(ageMatch[1], 10);
      if (ageNum >= 18 && ageNum <= 65) {
        extracted.birthDate = `${new Date().getFullYear() - ageNum}-06-15`;
      }
    }
  }

  // 6. Nationality & Domicile
  const natMatch = normalized.match(/(?:Kewarganegaraan|Warga\s*Negara|Nationality|Citizenship|国籍)\s*[:\-]\s*([^\n\r|,•]+)/i);
  if (natMatch) {
    const rawNat = natMatch[1].trim();
    if (/^(wni|indonesia|indonesian)$/i.test(rawNat)) extracted.nationality = "Indonesia";
    else if (/^(china|chinese|tiongkok|prc|中国)$/i.test(rawNat)) extracted.nationality = "China";
    else extracted.nationality = rawNat;
  } else if (/\b(?:Jakarta|Bandung|Surabaya|Tangerang|Bekasi|Depok|Bogor|Semarang|Yogyakarta|Medan|Cikarang|Karawang|Jabodetabek|Indonesia)\b/i.test(normalized) || /(?:\+62|08)/.test(normalized)) {
    extracted.nationality = "Indonesia";
  }

  const domMatch = normalized.match(/(?:Domisili|Domicile|Alamat|Address|Location|Lokasi|Kota)\s*[:\-]\s*([^\n\r|]+)/i);
  if (domMatch) {
    extracted.domicile = domMatch[1].trim();
  } else {
    const cityMatch = normalized.match(/\b(Jakarta(?:\s+(?:Selatan|Pusat|Barat|Timur|Utara))?|Bandung|Surabaya|Tangerang(?:\s+Selatan)?|Bekasi|Depok|Bogor|Semarang|Yogyakarta|Medan|Bali|Cikarang|Karawang|Jabodetabek)\b/i);
    if (cityMatch) extracted.domicile = cityMatch[1];
  }

  // 7. Education Level, Status & History (scoped to Education section first, highest degree wins)
  const eduScope = eduText || normalized;
  const detectEduLevel = (scope) => {
    if (/\b(?:phd|ph\.d|doctorate|doktor|s3|s-3|dr\.)\b/i.test(scope)) {
      return "doctorate";
    }
    if (/\b(?:master|magister|s2|s-2|m\.kom|m\.sc|m\.t|m\.m|mba|m\.eng|pascasarjana)\b/i.test(scope)) {
      return "master";
    }
    if (/\b(?:undergraduate|bachelor(?:'s)?|sarjana|s1|s-1|s\.kom|s\.t|s\.e|s\.h|s\.psi|s\.sos|b\.sc|b\.eng|b\.a|b\.comp)\b/i.test(scope)) {
      return "undergraduate";
    }
    if (/\b(?:diploma|d3|d-3|d4|d-4|ahli\s*madya|a\.md|associate|politeknik)\b/i.test(scope)) {
      return "diploma";
    }
    if (/\b(?:universitas|university|institut|institute)\b/i.test(scope)) {
      return "undergraduate";
    }
    return "";
  };
  extracted.education = detectEduLevel(eduScope) || detectEduLevel(normalized);

  // Detect whether the highest/latest education is still On Progress (e.g. "Present", "Sekarang", "On Progress", "Expected")
  const eduDateRanges = extractCvDateRanges(eduScope);
  const eduHasPresentRange = eduDateRanges.some(r => r.isPresent);
  const eduHasOngoingKeyword = /\b(?:on\s*progress|in\s*progress|ongoing|sedang\s*berjalan|sedang\s*menempuh|expected|kandidat\s*(?:magister|doktor)|master\s*candidate|phd\s*candidate|semester\s*\d+)\b/i.test(eduScope);
  extracted.educationStatus = (eduHasPresentRange || eduHasOngoingKeyword) ? "in_progress" : "graduated";

  const prefixUniMatch = eduScope.match(/\b((?:Universitas|Institut|Politeknik|Sekolah\s+Tinggi|University\s+of|Institute\s+of)\s+[A-Za-z0-9 &.'-]{2,55})/i);
  const suffixUniMatch = eduScope.match(/\b([A-Za-z][A-Za-z0-9 &.'-]{1,45}\s+(?:University|Institute|College|Polytechnic))\b/i);
  const rawInstitution = (suffixUniMatch ? suffixUniMatch[1] : (prefixUniMatch ? prefixUniMatch[1] : ""))
    .split(/\s*[|•]\s*/)[0]
    .replace(/\s+(?:Jan|Feb|Mar|Apr|May|Mei|Jun|Jul|Aug|Sep|Oct|Okt|Nov|Dec|Des)\b.*$/i, "")
    .trim();
  const eduDegreeLine = sections.education.find(l => /\b(?:bachelor|master|magister|doctorate|doktor|phd|sarjana|diploma|s1|s2|s3|d3|d4|computer\s*science|informatika|sistem\s*informasi|engineering|teknik|manajemen|ekonomi|akuntansi)\b/i.test(l));
  if (rawInstitution || extracted.education) {
    const defaultDeg = extracted.education === "doctorate"
      ? "Doktor (S3)"
      : extracted.education === "master"
        ? "Magister (S2)"
        : extracted.education === "diploma"
          ? "Diploma (D3/D4)"
          : "Sarjana (S1)";
    extracted.educationHistory.push({
      degree: eduDegreeLine && eduDegreeLine.length <= 75 ? eduDegreeLine.trim() : defaultDeg,
      institution: rawInstitution || "University / Higher Education",
      year: eduDateRanges.length > 0 ? eduDateRanges[0].raw : ((eduScope.match(/\b(200\d|201\d|202\d)\b/) || [])[1] || (extracted.educationStatus === "in_progress" ? "On Progress" : "Graduated"))
    });
  }

  // 8. Structured Work History (supports ATS "Role at Company | City  Month YYYY - Present" & "Role - Company (YYYY - YYYY)")
  const monthPatStr = "(?:Jan(?:uari|uary)?|Feb(?:ruari|ruary)?|Mar(?:et|ch)?|Apr(?:il)?|May|Mei|Jun(?:i|e)?|Jul(?:i|y)?|Aug(?:ust)?|Ag(?:t|u|st|ustus)|Sep(?:t|tember)?|Oct(?:ober)?|Okt(?:ober)?|Nov(?:ember)?|Nop|Dec(?:ember)?|Des(?:ember)?)\\.?";
  const presentPatStr = "(?:Present|Sekarang|Now|Current|Saat\\s*ini|Ongoing|Active)";
  const inlineDateRangeRe = new RegExp(
    `(${monthPatStr}\\s+(?:19[89]\\d|20[0-3]\\d)\\s*(?:-|–|—|to|s\\/d|sampai|hingga)\\s*(?:${monthPatStr}\\s+(?:19[89]\\d|20[0-3]\\d)|${presentPatStr})|(?:19[89]\\d|20[0-3]\\d)\\s*(?:-|–|—|to|s\\/d|sampai|hingga)\\s*(?:19[89]\\d|20[0-3]\\d|${presentPatStr}))`,
    "i"
  );

  const expLines = sections.experience.length > 0 ? sections.experience : [];
  if (expLines.length > 0) {
    let currentJob = null;
    for (const line of expLines) {
      const dateMatch = line.match(inlineDateRangeRe);
      if (dateMatch && !/^•/.test(line)) {
        if (currentJob) extracted.workHistory.push(currentJob);
        const period = dateMatch[1].trim();
        const beforeDate = line.slice(0, dateMatch.index).replace(/[\s|•\-–—(\[]+$/, "").trim();
        const leftSegment = beforeDate.split(/\s*\|\s*/)[0].trim();
        let role = leftSegment;
        let company = "";
        const atSplit = leftSegment.match(/^(.+?)\s+(?:at|di|@)\s+(.+)$/i);
        const dashSplit = !atSplit ? leftSegment.match(/^(.+?)\s+(?:-|–|—)\s+(.+)$/) : null;
        if (atSplit) {
          role = atSplit[1].trim();
          company = atSplit[2].trim();
        } else if (dashSplit) {
          role = dashSplit[1].trim();
          company = dashSplit[2].trim();
        }
        const parsedRange = extractCvDateRanges(period)[0] || null;
        currentJob = {
          role: role || "Professional Role",
          company: company || "-",
          period,
          desc: "",
          _bullets: [],
          _endIdx: parsedRange ? parsedRange.endIdx : 0,
          _isPresent: parsedRange ? parsedRange.isPresent : false
        };
      } else if (currentJob) {
        if (/^(?:job\s*responsibilities|responsibilities|deskripsi\s*pekerjaan|tanggung\s*jawab)\s*:?$/i.test(line)) continue;
        if (/^(?:internship|freelance|full[\s-]?time|part[\s-]?time|contract|kontrak|magang)$/i.test(line)) {
          if (currentJob.period && !currentJob.period.includes(line)) {
            currentJob.period = `${currentJob.period} (${line})`;
          }
          continue;
        }
        const cleanBullet = line.replace(/^[•\-–—*]+\s*/, "").trim();
        if (cleanBullet.length > 10 && currentJob._bullets.length < 3) {
          currentJob._bullets.push(cleanBullet);
        }
      }
    }
    if (currentJob) extracted.workHistory.push(currentJob);
  }

  // Fallback for parenthesized single-line work history (e.g. "Senior Backend Engineer - FinTech Unicorn (2021 - Present)")
  if (extracted.workHistory.length === 0) {
    const workLineMatches = Array.from(normalized.matchAll(/^([A-Za-z0-9 &\/,.()-]{3,60}?)\s*(?:-|@|at|di|–)\s*([A-Za-z0-9 &\/,.()-]{2,50}?)\s*\(([^)]*\d{4}[^)]*)\)/gm));
    for (const wm of workLineMatches.slice(0, 6)) {
      const period = wm[3].trim();
      const parsedRange = extractCvDateRanges(period)[0] || null;
      extracted.workHistory.push({
        role: wm[1].trim(),
        company: wm[2].trim(),
        period,
        desc: "Extracted automatically from uploaded CV document.",
        _bullets: [],
        _endIdx: parsedRange ? parsedRange.endIdx : 0,
        _isPresent: parsedRange ? parsedRange.isPresent : false
      });
    }
  }

  // Finalize workHistory descriptions & sort metadata
  const latestWorkEntry = extracted.workHistory.length > 0
    ? extracted.workHistory.slice().sort((a, b) => {
        if (a._isPresent !== b._isPresent) return a._isPresent ? -1 : 1;
        return (b._endIdx || 0) - (a._endIdx || 0);
      })[0]
    : null;
  extracted.workHistory = extracted.workHistory.slice(0, 8).map(item => ({
    role: item.role,
    company: item.company,
    period: item.period,
    desc: item._bullets && item._bullets.length > 0
      ? item._bullets.join(" ")
      : (item.desc || "Extracted automatically from uploaded CV document.")
  }));

  // 9. Years of Service / Experience (Explicit claim OR merged unique months from Work Experience section)
  const expExplicitMatch = normalized.match(/(\d+(?:\.\d+)?)\+?\s*(?:tahun|thn|years?|yrs?)\s*(?:of\s*)?(?:pengalaman|kerja|experience|exp)\b/i)
    || normalized.match(/(?:berpengalaman|pengalaman(?:\s+kerja)?|masa\s+kerja|total\s+experience|work\s+experience|experience)\s*(?:lebih\s+dari|selama|minimal|sekitar|kurang\s+lebih|over|more\s+than|at\s+least|>|:|-)?\s*(\d+(?:\.\d+)?)\+?\s*(?:tahun|thn|years?|yrs?)/i);

  const expRanges = expText
    ? extractCvDateRanges(expText)
    : extractCvDateRanges(
        normalized.split("\n").filter(l => !/\b(?:pend\.|pendidikan|education|universitas|institut|politeknik|university|college|bachelor|sarjana|master|magister|s1|s2|d3|d4|sma|smk|course|kursus|certified)\b/i.test(l)).join("\n")
      );
  const computedExp = computeUniqueExperienceFromRanges(expRanges);

  if (expExplicitMatch) {
    extracted.years = Math.min(40, Math.round(parseFloat(expExplicitMatch[1])));
  } else if (computedExp.years !== undefined) {
    extracted.years = computedExp.years;
  }

  // 10. Languages (Explicit + Certifications + Prose Language Detection)
  const detectedLangs = [];
  const addLang = (lang) => { if (!detectedLangs.includes(lang)) detectedLangs.push(lang); };
  if (/\b(?:Indonesian|Bahasa\s*Indonesia|Indonesia)\b/i.test(normalized) || extracted.nationality === "Indonesia") addLang("Indonesian");
  if (/\b(?:English|Inggris|TOEFL|IELTS|TOEIC|LIA)\b/i.test(normalized)) addLang("English");
  if (/\b(?:Mandarin|Chinese|Tionghoa|HSK)\b|中文|普通话/i.test(normalized)) addLang("Mandarin");
  if (/\b(?:Japanese|Jepang|JLPT)\b|日本語/i.test(normalized)) addLang("Japanese");
  if (/\b(?:Korean|Korea|TOPIK)\b/i.test(normalized)) addLang("Korean");
  if (/\b(?:Arabic|Arab)\b/i.test(normalized)) addLang("Arabic");
  if (/\b(?:German|Jerman)\b/i.test(normalized)) addLang("German");
  if (/\b(?:French|Prancis)\b/i.test(normalized)) addLang("French");

  // Auto-detect English if CV itself is predominantly written in English
  if (!detectedLangs.includes("English")) {
    const englishMarkers = [
      /\bWORK\s+EXPERIENCE\b/i,
      /\bEDUCATION\b/i,
      /\bJob\s+Responsibilities\b/i,
      /\bTechnical\s+Skills\b/i,
      /\bBachelor(?:'s)?\s+Degree\b/i,
      /\bTroubleshooting\b/i,
      /\bCollaborating\b/i,
      /\bSpecializing\s+in\b/i,
      /\bSoft\s+Skills\b/i
    ];
    const enHits = englishMarkers.filter(re => re.test(normalized)).length;
    if (enHits >= 3) addLang("English");
  }
  if (detectedLangs.length > 0) {
    extracted.language = detectedLangs.join(", ");
  }

  // 11. Skills (Symbol-safe boundary matcher + expanded skill dictionary + Skills section parser)
  const knownSkills = [
    "Kubernetes", "Docker", "Golang", "Go", "Java", "Spring Boot", "Python", "FastAPI", "Django",
    "React", "Next.js", "Vue", "Angular", "Node.js", "TypeScript", "JavaScript", "HTML", "CSS",
    "PHP", "Laravel", "C#", "C++", ".NET", "Unity", "Flutter", "Kotlin", "Swift", "Android",
    "AWS", "GCP", "Azure", "PostgreSQL", "MySQL", "MongoDB", "Kafka", "Redis", "SQL",
    "Figma", "UI/UX", "Wireframing", "Prototyping", "User Research", "Usability Testing",
    "Canva", "Adobe Photoshop", "Adobe Illustrator", "Adobe Premiere Pro", "Photoshop", "CapCut",
    "Tableau", "Power BI", "Machine Learning", "Data Analysis", "Excel", "Microsoft Office",
    "Git", "GitHub", "Visual Studio Code", "Android Studio", "Trello", "Jira", "Scrum", "Agile",
    "Product Management", "Microservices", "CI/CD", "Terraform", "DevOps", "Linux", "Networking",
    "Technical Support", "IT Support", "Troubleshooting", "Oracle EBS", "SAP", "ERP", "CEISA",
    "Import/Export", "Customs", "Supply Chain", "Logistics", "Accounting", "Brevet A/B", "Tax",
    "Financial Modeling", "Recruitment", "HRIS", "Digital Marketing", "SEO", "SEM",
    "Mandarin Translation", "Presales", "B2B Sales"
  ];
  const skillSet = new Map();
  const addSkill = (s) => {
    const clean = String(s || "").trim();
    if (!clean || clean.length < 2 || clean.length > 35) return;
    const key = clean.toLowerCase();
    if (!skillSet.has(key)) skillSet.set(key, clean);
  };

  for (const skill of knownSkills) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`, "i");
    if (re.test(normalized)) addSkill(skill);
  }
  // Also parse explicit bullet items inside Skills / Tools section (e.g. "Development: HTML, CSS, JavaScript")
  if (skillsText) {
    for (const rawLine of sections.skills) {
      const cleanedLine = rawLine.replace(/^[•\-–—*]+\s*/, "").trim();
      if (!cleanedLine || /^visit\s*me\s*at|^portfolio|^http|\.art$|\.com$/i.test(cleanedLine)) continue;
      const colonIdx = cleanedLine.indexOf(":");
      const valuesPart = (colonIdx !== -1 ? cleanedLine.slice(colonIdx + 1) : cleanedLine).replace(/\([^)]*\)/g, "");
      if (valuesPart.includes(",")) {
        valuesPart.split(/[,;]/).forEach(token => {
          const item = token.replace(/[()]/g, "").trim();
          if (item.length >= 2 && item.length <= 32 && !/\d{4}/.test(item)) addSkill(item);
        });
      }
    }
  }
  // Remove redundant generic "Photoshop" if "Adobe Photoshop" is already present
  if (skillSet.has("adobe photoshop")) skillSet.delete("photoshop");
  extracted.skills = Array.from(skillSet.values());

  // 12. Target / Recommended Position (Explicit > Header Headline > Latest Work Role > Master Match > Weighted Keywords)
  const explicitPosMatch = normalized.match(/(?:Posisi\s*yang\s*Dilamar|Posisi\s*Tujuan|Applied\s*Position|Target\s*Position|Current\s*Role|Job\s*Title|Posisi|Jabatan|Role)\s*[:\-]\s*([^\n\r|]+)/i);
  if (explicitPosMatch) {
    extracted.position = explicitPosMatch[1].trim();
  }

  // Priority 2: Headline immediately below candidate name in header (e.g. "Technical Support L2")
  if (!extracted.position && nameLineIndex >= 0 && sections.header.length > nameLineIndex + 1) {
    const nextLine = sections.header[nameLineIndex + 1].trim();
    if (
      nextLine.length >= 3 && nextLine.length <= 58 &&
      !nextLine.includes("@") &&
      !/http|linkedin|github|www\.|\d{4,}/i.test(nextLine) &&
      !/[.!?]$/.test(nextLine) &&
      !/^(?:Jakarta|Bandung|Surabaya|Bekasi|Tangerang|Depok|Bogor|Indonesia)$/i.test(nextLine) &&
      nextLine.split(/\s+/).length <= 7
    ) {
      extracted.position = nextLine;
    }
  }

  // Priority 3: Most recent role from Work Experience
  if (!extracted.position && latestWorkEntry && latestWorkEntry.role && latestWorkEntry.role !== "Professional Role") {
    extracted.position = latestWorkEntry.role;
  }

  // Priority 4: Exact match from masterPositions
  if (!extracted.position && Array.isArray(masterPositions)) {
    for (const pos of masterPositions) {
      if (new RegExp(`(?<![A-Za-z0-9])${pos.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9])`, "i").test(normalized)) {
        extracted.position = pos;
        break;
      }
    }
  }

  // Priority 5: Weighted keyword scoring (avoids single incidental word hijacking the role)
  if (!extracted.position) {
    const textNoContact = normalized.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, " ").replace(/https?:\/\/\S+/g, " ");
    const roleCandidates = [
      { title: "Technical Support Specialist", patterns: [/\btechnical\s+support\b/gi, /\bit\s+support\b/gi, /\btroubleshooting\b/gi, /\bl1\s+support\b|\bl2\b/gi] },
      { title: "UI/UX Designer", patterns: [/\bui\/ux\b/gi, /\bfigma\b/gi, /\bwireframing\b/gi, /\bprototyping\b/gi, /\bproduct\s+designer\b/gi] },
      { title: "Customs Documentation Specialist", patterns: [/\bcustoms\b/gi, /\bceisa\b/gi, /\bimport\/export\b|\bekspor\b|\bimpor\b/gi, /\bppjk\b/gi] },
      { title: "Lead Cloud Architect", patterns: [/\bcloud\s+architect\b/gi, /\bkubernetes\b/gi, /\bterraform\b/gi, /\bdevops\b/gi, /\baws\b|\bgcp\b|\bazure\b/gi] },
      { title: "Fullstack Engineer (React & Node.js)", patterns: [/\bfullstack\b|\bfull[\s-]stack\b/gi, /\breact\b/gi, /\bnext\.js\b/gi, /\bnode\.js\b/gi] },
      { title: "Senior Backend Engineer", patterns: [/\bbackend\b/gi, /\bgolang\b/gi, /\bspring\s+boot\b/gi, /\bmicroservices?\b/gi] },
      { title: "Technical Product Manager", patterns: [/\bproduct\s+manager\b/gi, /\bproduct\s+owner\b/gi, /\broadmap\b/gi] },
      { title: "Mandarin Interpreter", patterns: [/\binterpreter\b/gi, /\btranslator\b|\bpenerjemah\b/gi, /\bmandarin\b/gi] },
      { title: "Finance & Tax Specialist", patterns: [/\bfinance\b/gi, /\baccounting\b|\bakuntansi\b/gi, /\btax\b|\bpajak\b/gi, /\bbrevet\b/gi] },
      { title: "HR & Talent Specialist", patterns: [/\bhuman\s+resources\b/gi, /\brecruitment\b|\brekruiter\b/gi, /\btalent\s+acquisition\b/gi] },
      { title: "Presales Lead", patterns: [/\bpresales\b/gi, /\bsolution\s+architect\b/gi] }
    ];
    let bestRole = "";
    let bestScore = 0;
    for (const rc of roleCandidates) {
      let score = 0;
      for (const pat of rc.patterns) {
        const hits = textNoContact.match(pat);
        if (hits) score += Math.min(3, hits.length);
      }
      if (score > bestScore) {
        bestScore = score;
        bestRole = rc.title;
      }
    }
    if (bestScore >= 2) extracted.position = bestRole;
  }

  // 13. Target Company (only if explicitly mentioned as target/applied company)
  const explicitCompanyMatch = normalized.match(/(?:Target\s*Company|Perusahaan\s*Tujuan|Melamar\s*ke|Apply\s*to)\s*[:\-]\s*([^\n\r|]+)/i);
  if (explicitCompanyMatch) {
    extracted.company = explicitCompanyMatch[1].trim();
  }

  // 14. Salary Expectation
  const salaryMatch = normalized.match(/(?:Expected\s*Salary|Ekspektasi\s*Gaji|Gaji\s*Diharapkan|Salary\s*Expectation)\s*[:\-]\s*([^\n\r|]+)/i);
  if (salaryMatch) {
    extracted.salaryExpectation = salaryMatch[1].trim();
  }

  // 15. Professional Summary (Explicit section > Headerless intro paragraph > Synthesized fallback)
  let summaryParts = [];
  if (summarySectionText && summarySectionText.length >= 20) {
    summaryParts.push(summarySectionText.replace(/\n+/g, " ").replace(/\s{2,}/g, " ").trim());
  } else {
    // Capture headerless intro paragraph below contact info (common in modern ATS resumes)
    const introLines = sections.header.filter((l, idx) => {
      if (idx === nameLineIndex) return false;
      if (extracted.position && l.toLowerCase() === extracted.position.toLowerCase()) return false;
      if (l.includes("@") || /linkedin\.com|github\.com/i.test(l)) return false;
      if (skipHeaderPattern.test(l)) return false;
      if (/^(?:Nama|Full\s*Name|Jenis\s*Kelamin|Tanggal\s*Lahir|Kewarganegaraan|Domisili|Email|No\.?\s*HP|Posisi|Perusahaan|Bahasa|Pendidikan|Ekspektasi)/i.test(l)) return false;
      return l.length >= 25;
    });
    const introPara = introLines.join(" ").replace(/\s{2,}/g, " ").replace(/\.{2,}$/, ".").trim();
    if (introPara.length >= 45) {
      summaryParts.push(introPara);
    } else {
      const fallbackParts = [];
      if (extracted.position) fallbackParts.push(extracted.position);
      if (extracted.years !== undefined) fallbackParts.push(`${extracted.years} tahun pengalaman`);
      if (extracted.domicile) fallbackParts.push(`berdomisili di ${extracted.domicile}`);
      if (fallbackParts.length > 0) summaryParts.push(`Kandidat profesional: ${fallbackParts.join(" • ")}.`);
    }
  }
  if (extracted.skills.length > 0) {
    const skillsLine = `Keahlian Utama: ${extracted.skills.slice(0, 12).join(", ")}.`;
    if (!summaryParts[0] || summaryParts[0].length < 220) {
      summaryParts.push(skillsLine);
    }
  }
  extracted.summary = summaryParts.join("\n").trim();

  return extracted;
}

/** Auto-fill ALL fields inside #formAddCandidate cleanly and render extracted + missing badges */
function autoFillAddCandidateForm(extracted, sourceLabel = "CV") {
  let filledCount = 0;

  // Reset fields that might hold stale defaults from HTML or previous CV upload
  const resetIfMissing = (id, hasVal, emptyVal = "") => {
    if (hasVal) return;
    const el = document.getElementById(id);
    if (el) el.value = emptyVal;
  };
  resetIfMissing("addBirthDate", Boolean(extracted.birthDate), "");
  resetIfMissing("addYears", extracted.years !== undefined, "");
  resetIfMissing("addEmail", Boolean(extracted.email), "");
  resetIfMissing("addPhone", Boolean(extracted.phone), "");
  resetIfMissing("addSummary", Boolean(extracted.summary), "");
  resetIfMissing("addCompanySelect", Boolean(extracted.company), "");

  const fillField = (id, val, isSelect = false) => {
    if (val === undefined || val === null || val === "") return;
    const el = document.getElementById(id);
    if (!el) return;
    if (isSelect) {
      setSelectOrAppendOption(el, String(val));
    } else if (el.tagName === "SELECT") {
      const targetLower = String(val).trim().toLowerCase();
      const matchedOpt = Array.from(el.options).find(o => o.value.toLowerCase() === targetLower);
      if (matchedOpt) el.value = matchedOpt.value;
    } else {
      el.value = String(val);
    }
    flashInputHighlight(el);
    filledCount++;
  };

  fillField("addName", extracted.name);
  fillField("addNationality", extracted.nationality || "Indonesia");
  fillField("addGender", extracted.gender);
  fillField("addBirthDate", extracted.birthDate);
  fillField("addEducation", extracted.education);
  if (extracted.education) fillField("addEducationStatus", extracted.educationStatus || "graduated");
  if (extracted.years !== undefined) fillField("addYears", extracted.years);
  fillField("addLanguage", extracted.language);
  if (extracted.position) fillField("addPositionSelect", extracted.position, true);
  if (extracted.company) fillField("addCompanySelect", extracted.company, true);
  fillField("addEmail", extracted.email);
  fillField("addPhone", extracted.phone);
  fillField("addSummary", extracted.summary);

  const missingLabels = [];
  if (!extracted.gender) missingLabels.push("Jenis Kelamin");
  if (!extracted.birthDate) missingLabels.push("Tanggal Lahir");
  if (!extracted.email) missingLabels.push("Email");
  if (!extracted.phone) missingLabels.push("No. HP");

  const pillsBox = document.getElementById("cvParseExtractedPills");
  if (pillsBox) {
    pillsBox.style.display = "flex";
    const badges = [
      `<span class="parse-extracted-badge parse-extracted-badge--ok">${filledCount} Kolom Auto-Fill (${escapeHtml(sourceLabel)})</span>`
    ];
    if (extracted.name) badges.push(`<span class="parse-extracted-badge">Nama: ${escapeHtml(extracted.name)}</span>`);
    if (extracted.email) badges.push(`<span class="parse-extracted-badge">Email: ${escapeHtml(extracted.email)}</span>`);
    if (extracted.phone) badges.push(`<span class="parse-extracted-badge">HP: ${escapeHtml(extracted.phone)}</span>`);
    if (extracted.gender) badges.push(`<span class="parse-extracted-badge">Gender: ${escapeHtml(extracted.gender)}</span>`);
    if (extracted.birthDate) badges.push(`<span class="parse-extracted-badge">Lahir: ${escapeHtml(extracted.birthDate)}</span>`);
    if (extracted.education) badges.push(`<span class="parse-extracted-badge">Pendidikan: ${escapeHtml(formatEducationLabel(extracted.education, extracted.educationStatus))}</span>`);
    if (extracted.years !== undefined) badges.push(`<span class="parse-extracted-badge">Exp: ${extracted.years} thn</span>`);
    if (extracted.language) badges.push(`<span class="parse-extracted-badge">Bahasa: ${escapeHtml(extracted.language)}</span>`);
    if (extracted.position) badges.push(`<span class="parse-extracted-badge">Posisi: ${escapeHtml(extracted.position)}</span>`);
    if (extracted.workHistory?.length) badges.push(`<span class="parse-extracted-badge">Riwayat Kerja: ${extracted.workHistory.length} posisi</span>`);
    if (extracted.skills?.length) badges.push(`<span class="parse-extracted-badge">Skills (${extracted.skills.length}): ${escapeHtml(extracted.skills.slice(0, 6).join(", "))}${extracted.skills.length > 6 ? "…" : ""}</span>`);
    if (missingLabels.length > 0) {
      badges.push(`<span class="parse-extracted-badge" style="background: rgba(245, 158, 11, 0.14); color: var(--text-secondary); border: 1px dashed rgba(245, 158, 11, 0.55);">Tidak ada di CV (isi manual): ${escapeHtml(missingLabels.join(", "))}</span>`);
    }
    pillsBox.innerHTML = badges.join("");
  }

  return filledCount;
}

/** Auto-fill fields inside #formApplyJob */
function autoFillApplyJobForm(extracted, sourceLabel = "CV") {
  let filledCount = 0;
  const fillApply = (id, val) => {
    if (val === undefined || val === null || val === "") return;
    const el = document.getElementById(id);
    if (!el) return;
    el.value = String(val);
    flashInputHighlight(el);
    filledCount++;
  };

  fillApply("applyFullName", extracted.name);
  fillApply("applyEmail", extracted.email);
  fillApply("applyPhone", sanitizePhoneInput(extracted.phone));
  if (extracted.years !== undefined) fillApply("applyYears", extracted.years);
  fillApply("applyEducation", extracted.education);
  if (extracted.salaryExpectation) {
    const parsedSal = parseSalaryRangeToMinMax(extracted.salaryExpectation);
    fillApply("applySalary", parsedSal.min || formatRupiahDigits(extracted.salaryExpectation));
  }
  fillApply("applyCoverLetter", extracted.summary);

  const statusText = document.getElementById("applyCvStatusText");
  if (statusText) {
    statusText.textContent = `Berhasil mengisi ${filledCount} kolom dari ${sourceLabel}`;
    statusText.style.color = "var(--success-color)";
  }
  return filledCount;
}

/** Handle file upload event for Add Candidate or Apply Job modals */
async function handleCvFileSelected(file, mode = "add") {
  if (!file) return;
  if (!isSupportedCvFile(file.name)) {
    const fileInp = document.getElementById(mode === "add" ? "cvUploadFileInput" : "applyCvFileInput");
    if (fileInp) fileInp.value = "";
    await showAlertDialog({
      title: t("alertUnsupportedCvTitle"),
      message: t("alertUnsupportedCvMsg").replace("{filename}", file.name),
      type: "warning",
      okText: t("btnUnderstood")
    });
    return;
  }
  const sizeKb = (file.size / 1024).toFixed(1);

  if (mode === "add") {
    const mainLabel = document.getElementById("cvDropzoneMainLabel");
    if (mainLabel) mainLabel.textContent = `Sedang membaca & mengekstrak "${file.name}"...`;
  } else {
    const statusText = document.getElementById("applyCvStatusText");
    if (statusText) statusText.textContent = `Sedang membaca & mengekstrak "${file.name}"...`;
  }

  try {
    let fileDataUrl = null;
    try {
      fileDataUrl = await readFileAsDataUrl(file);
    } catch (readErr) {
      console.warn("Could not read uploaded CV as Data URL:", readErr);
    }

    const rawText = await extractTextFromCvFile(file);
    if (!rawText || rawText.trim().length < 5) {
      if (mode === "add") {
        const mainLabel = document.getElementById("cvDropzoneMainLabel");
        if (mainLabel) mainLabel.textContent = t("lblCvDropzoneSub");
      }
      showAlertDialog({
        title: t("alertCvNoTextTitle"),
        message: t("alertCvNoTextMsg").replace("{filename}", file.name),
        type: "warning",
        okText: t("btnUnderstood")
      });
      return;
    }

    const parsed = parseCvTextToStructuredData(rawText, file.name);
    pendingUploadedCvData = {
      mode,
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type || "application/octet-stream",
      fileDataUrl,
      rawText,
      parsed
    };

    if (mode === "add") {
      const mainLabel = document.getElementById("cvDropzoneMainLabel");
      if (mainLabel) mainLabel.textContent = t("lblCvDropzoneSub");

      const chip = document.getElementById("cvUploadedFileChip");
      const chipName = document.getElementById("cvUploadedFileName");
      if (chip && chipName) {
        chipName.textContent = `${file.name} (${sizeKb} KB) — ${t("cvAutoExtracted")}`;
        chip.style.display = "flex";
      }

      const rawBox = document.getElementById("rawCvParseText");
      if (rawBox) rawBox.value = rawText;

      const count = autoFillAddCandidateForm(parsed, file.name);
      showToast(t("msgCvProcessed").replace("{fileName}", file.name).replace("{count}", count));
    } else {
      const count = autoFillApplyJobForm(parsed, file.name);
      showToast(`CV "${file.name}" diproses! ${count} kolom lamaran terisi otomatis.`);
    }
  } catch (err) {
    console.error("CV upload extraction error:", err);
    if (mode === "add") {
      const mainLabel = document.getElementById("cvDropzoneMainLabel");
      if (mainLabel) mainLabel.textContent = t("lblCvDropzoneSub");
    }
    showAlertDialog({
      title: t("alertCvReadFailedTitle"),
      message: t("alertCvReadFailedMsg").replace("{filename}", file.name),
      type: "warning",
      okText: t("btnUnderstood")
    });
  }
}

function initCvUploadAndParserHandlers() {
  const dropzone = document.getElementById("cvUploadDropzone");
  const fileInput = document.getElementById("cvUploadFileInput");
  const btnSelectFile = document.getElementById("btnSelectCvFile");
  const btnClearFile = document.getElementById("btnClearUploadedCv");
  const btnToggleRaw = document.getElementById("btnToggleRawCvText");
  const rawWrap = document.getElementById("rawCvParseWrap");
  const btnSample = document.getElementById("btnLoadSampleCv");

  const triggerPicker = (e) => {
    if (e) e.stopPropagation();
    fileInput?.click();
  };

  btnSelectFile?.addEventListener("click", triggerPicker);
  dropzone?.addEventListener("click", e => {
    if (e.target.closest("#btnSelectCvFile")) return;
    fileInput?.click();
  });
  dropzone?.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput?.click();
    }
  });

  if (dropzone) {
    ["dragenter", "dragover"].forEach(evtName => {
      dropzone.addEventListener(evtName, e => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.add("drag-over");
      });
    });
    ["dragleave", "drop"].forEach(evtName => {
      dropzone.addEventListener(evtName, e => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.remove("drag-over");
      });
    });
    dropzone.addEventListener("drop", e => {
      const file = e.dataTransfer?.files?.[0];
      if (file) handleCvFileSelected(file, "add");
    });
  }

  fileInput?.addEventListener("change", e => {
    const file = e.target.files?.[0];
    if (file) handleCvFileSelected(file, "add");
  });

  btnClearFile?.addEventListener("click", () => {
    resetCvUploadUi("add");
    showToast(t("msgCvCleared"));
  });

  btnToggleRaw?.addEventListener("click", () => {
    if (!rawWrap) return;
    const isHidden = rawWrap.style.display === "none" || !rawWrap.style.display;
    rawWrap.style.display = isHidden ? "block" : "none";
    if (isHidden) document.getElementById("rawCvParseText")?.focus();
  });

  btnSample?.addEventListener("click", () => {
    const sampleText = [
      "CURRICULUM VITAE",
      "Nama Lengkap: Maya Indah Kusuma",
      "Jenis Kelamin: Perempuan",
      "Tanggal Lahir: 14 Agustus 1998",
      "Kewarganegaraan: Indonesia",
      "Domisili: Jakarta Selatan",
      "Email: maya.indah@fintech.co.id",
      "No. HP / WhatsApp: +62 813-8899-7711",
      "Posisi Tujuan: Senior Backend Engineer",
      "Perusahaan Tujuan: Shopee Indonesia",
      "Bahasa: Indonesian, English, Mandarin (HSK 4)",
      "Pendidikan: S1 Teknik Informatika - Institut Teknologi Bandung (2016 - 2020)",
      "Ekspektasi Gaji: IDR 25,000,000",
      "",
      "RINGKASAN PROFESIONAL:",
      "Senior Backend Engineer berpengalaman lebih dari 6 tahun membangun arsitektur microservices berkecepatan tinggi menggunakan Golang, Docker, Kubernetes, PostgreSQL, dan Apache Kafka.",
      "",
      "CORE SKILLS:",
      "Golang, Docker, Kubernetes, PostgreSQL, Redis, Kafka, Microservices, CI/CD, AWS",
      "",
      "PENGALAMAN KERJA:",
      "Senior Backend Engineer - FinTech Unicorn Jakarta (2021 - Present)",
      "Backend Developer - Digital Payment Solutions (2020 - 2021)"
    ].join("\n");

    const rawBox = document.getElementById("rawCvParseText");
    if (rawBox) rawBox.value = sampleText;
    const parsed = parseCvTextToStructuredData(sampleText, "CV_Maya_Indah_Kusuma.pdf");
    pendingUploadedCvData = {
      mode: "add",
      fileName: "CV_Maya_Indah_Kusuma.pdf",
      fileSize: sampleText.length,
      rawText: sampleText,
      parsed
    };
    const chip = document.getElementById("cvUploadedFileChip");
    const chipName = document.getElementById("cvUploadedFileName");
    if (chip && chipName) {
      chipName.textContent = "CV_Maya_Indah_Kusuma.pdf (Contoh Demo)";
      chip.style.display = "flex";
    }
    const count = autoFillAddCandidateForm(parsed, "Contoh CV Demo");
    showToast(t("msgCvSampleProcessed").replace("{count}", count));
  });

  // Apply Job Modal CV Upload bindings
  const applyFileInput = document.getElementById("applyCvFileInput");
  document.getElementById("btnSelectApplyCvFile")?.addEventListener("click", () => {
    applyFileInput?.click();
  });
  applyFileInput?.addEventListener("change", e => {
    const file = e.target.files?.[0];
    if (file) handleCvFileSelected(file, "apply");
  });
}

function handleRunCvParser() {
  const rawBox = document.getElementById("rawCvParseText");
  const rawWrap = document.getElementById("rawCvParseWrap");
  const rawText = rawBox ? rawBox.value.trim() : "";

  if (!rawText) {
    if (rawWrap) rawWrap.style.display = "block";
    showAlertDialog({
      title: t("alertNotification"),
      message: t("alertEmptyCv"),
      type: "warning",
      okText: t("btnUnderstood")
    });
    return;
  }

  const parsed = parseCvTextToStructuredData(rawText);
  if (!pendingUploadedCvData || pendingUploadedCvData.mode !== "add") {
    pendingUploadedCvData = {
      mode: "add",
      fileName: "Pasted_Resume_Text.txt",
      fileSize: rawText.length,
      rawText,
      parsed
    };
  } else {
    pendingUploadedCvData.rawText = rawText;
    pendingUploadedCvData.parsed = parsed;
  }

  const count = autoFillAddCandidateForm(parsed, "Teks CV");
  showToast(t("msgCvTextProcessed").replace("{count}", count));
}
