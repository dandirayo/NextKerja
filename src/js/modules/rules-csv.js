/**
 * NextKerja - 6-Rule Recommendation Engine & RFC-4180 CSV Import/Export
 * Loaded as classic <script defer> before app.js for offline file:// compatibility.
 */

function subtractMonthsSafe(baseDate, months) {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  const origDay = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() - months);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(origDay, maxDay));
  return d;
}

function parseLocalDateOnly(timestampStr) {
  const datePart = String(timestampStr || "").split(" ")[0].trim();
  const m = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function evaluateRecRepeatRules(candidate, targetCompany, targetPosition, currentConsultant = activeUser.name) {
  if (!candidate) {
    return { blocked: true, message: "Invalid candidate record.", requiresReason: false, requiresManager: false };
  }
  const compNorm = String(targetCompany || "").toLowerCase().trim();
  const posNorm = String(targetPosition || "").toLowerCase().trim();
  const currentBadge = computeCandidateBadge(candidate);

  // Condition 1: Blacklist 91
  if (currentBadge === 91) {
    return { blocked: true, message: "Action blocked: Candidate is Blacklisted (Code 91) and cannot be recommended.", requiresReason: false, requiresManager: false };
  }

  // Condition 1B (Rule 2): Recent Entry / Active Onboarded Placement (Code 40 / 41)
  if (currentBadge === 40 || currentBadge === 41) {
    return {
      blocked: true,
      message: `Action blocked: Candidate has already started work / onboarded (Code ${currentBadge} - ${getStatusName(currentBadge)}) and cannot be recommended.`,
      requiresReason: false,
      requiresManager: false
    };
  }

  const recs = candidate.recommendations || [];
  const windowMonths = parseInt(systemSettings?.duplicateWindowMonths, 10) || 6;
  const cutoffDate = subtractMonthsSafe(new Date(), windowMonths);

  // Condition 2: Same company + same position, previous recommendation still active
  const activeSame = recs.find(r =>
    r.isActive !== false &&
    !STATUS_CODES[r.statusCode]?.isFailed &&
    String(r.company || "").toLowerCase().trim() === compNorm &&
    String(r.position || "").toLowerCase().trim() === posNorm
  );
  if (activeSame) {
    return {
      blocked: true,
      message: `Action blocked: Candidate already has an ongoing recommendation for this company and position (${activeSame.company} - ${activeSame.position}, Status: ${activeSame.statusCode}).`,
      requiresReason: false,
      requiresManager: false
    };
  }

  // Condition 3: Same company, by another consultant, within configured window
  const diffConsultantWithin6Mo = recs.find(r => {
    const rDate = parseLocalDateOnly(r.timestamp);
    const isWithin = rDate !== null && rDate >= cutoffDate;
    const isSameComp = String(r.company || "").toLowerCase().trim() === compNorm;
    const isDiffCons = r.consultantName ? !isConsultantMatch(r.consultantName, currentConsultant, r.consultantId, activeUser?.id) : false;
    return isSameComp && isWithin && isDiffCons;
  });
  if (diffConsultantWithin6Mo) {
    return {
      blocked: false,
      message: `Warning: Recommended to this company by another consultant (${diffConsultantWithin6Mo.consultantName}) in the last ${windowMonths} months. Manager approval and justification required.`,
      requiresReason: true,
      requiresManager: true
    };
  }

  // Condition 4: Same company within configured window
  const sameCompWithin6Mo = recs.find(r => {
    const rDate = parseLocalDateOnly(r.timestamp);
    return rDate !== null && rDate >= cutoffDate && String(r.company || "").toLowerCase().trim() === compNorm;
  });
  if (sameCompWithin6Mo) {
    return {
      blocked: false,
      message: `Notice: Candidate was recommended to this company within the last ${windowMonths} months. Reason is mandatory.`,
      requiresReason: true,
      requiresManager: false
    };
  }

  // Condition 5: Candidate currently in code 31 (Offer Accepted)
  if (currentBadge === 31) {
    return {
      blocked: false,
      message: "Notice: Candidate already accepted an offer (Code 31). Reason is required.",
      requiresReason: true,
      requiresManager: false
    };
  }

  // Condition 6: Otherwise -> Allowed
  return { blocked: false, message: "", requiresReason: false, requiresManager: false };
}

function openRecRepeatModal(candidateId) {
  const c = candidates.find(item => item.id === candidateId);
  if (!c) return;

  const dialog = document.getElementById("recRepeatModal");
  if (!dialog) return;

  const compInput = document.getElementById("recRepeatCompany");
  const posInput = document.getElementById("recRepeatPosition");
  const mgrCheck = document.getElementById("recRepeatManagerCheck");

  if (compInput && compInput.tagName === "SELECT") {
    populateCompanyAndPositionSelects(compInput.id, posInput?.id);
  }

  syncMasterDatalists();
  document.getElementById("recRepeatCandidateId").value = c.id;
  document.getElementById("recRepeatCandidateName").value = c.name;
  const consInput = document.getElementById("recRepeatConsultant");
  if (consInput) consInput.value = activeUser.name;
  if (posInput) posInput.value = c.recommendedPosition || "";
  if (compInput) compInput.value = c.recommendedCompany || "";
  document.getElementById("recRepeatReason").value = "";
  document.getElementById("recRepeatNotes").value = "";
  if (mgrCheck) {
    mgrCheck.checked = false;
    mgrCheck.required = false;
  }

  const warnBanner = document.getElementById("recRepeatWarningBanner");
  const reasonBox = document.getElementById("recRepeatReasonGroup");
  const mgrBox = document.getElementById("recRepeatManagerApprovalGroup");
  const submitBtn = document.getElementById("btnSubmitRecRepeat");

  if (warnBanner) { warnBanner.style.display = "none"; warnBanner.textContent = ""; }
  if (reasonBox) reasonBox.style.display = "none";
  if (mgrBox) mgrBox.style.display = "none";
  if (submitBtn) submitBtn.disabled = false;

  const verifyRulesLive = () => {
    const comp = document.getElementById("recRepeatCompany")?.value.trim();
    const pos = document.getElementById("recRepeatPosition")?.value.trim();
    if (!comp) {
      if (warnBanner) { warnBanner.style.display = "none"; warnBanner.textContent = ""; }
      if (reasonBox) reasonBox.style.display = "none";
      if (mgrBox) mgrBox.style.display = "none";
      if (submitBtn) submitBtn.disabled = false;
      return;
    }

    const evalResult = evaluateRecRepeatRules(c, comp, pos, activeUser.name);
    if (evalResult.blocked) {
      if (warnBanner) {
        warnBanner.style.display = "block";
        warnBanner.style.borderColor = "var(--danger-dot)";
        warnBanner.style.color = "var(--danger-dot)";
        warnBanner.textContent = evalResult.message;
      }
      if (submitBtn) submitBtn.disabled = true;
    } else if (evalResult.message) {
      if (warnBanner) {
        warnBanner.style.display = "block";
        warnBanner.style.borderColor = "var(--warning-color)";
        warnBanner.style.color = "var(--warning-color)";
        warnBanner.textContent = evalResult.message;
      }
      if (submitBtn) submitBtn.disabled = false;
    } else {
      if (warnBanner) warnBanner.style.display = "none";
      if (submitBtn) submitBtn.disabled = false;
    }

    if (reasonBox) {
      reasonBox.style.display = evalResult.requiresReason ? "flex" : "none";
      const reasonInput = document.getElementById("recRepeatReason");
      if (reasonInput) reasonInput.required = evalResult.requiresReason;
    }

    if (mgrBox) {
      mgrBox.style.display = evalResult.requiresManager ? "flex" : "none";
      const mgrCheck = document.getElementById("recRepeatManagerCheck");
      if (mgrCheck) mgrCheck.required = evalResult.requiresManager;
    }
  };

  if (compInput) {
    compInput.oninput = verifyRulesLive;
    compInput.onchange = verifyRulesLive;
  }
  if (posInput) {
    posInput.oninput = verifyRulesLive;
    posInput.onchange = verifyRulesLive;
  }

  verifyRulesLive();
  dialog.showModal();
}

function handleRecRepeatSubmit(e) {
  e.preventDefault();
  const id = document.getElementById("recRepeatCandidateId")?.value;
  const pos = document.getElementById("recRepeatPosition")?.value.trim();
  const comp = document.getElementById("recRepeatCompany")?.value.trim();
  const statusCode = parseInt(document.getElementById("recRepeatStatusCode")?.value || "10", 10);
  const consultant = activeUser.name;
  const reason = document.getElementById("recRepeatReason")?.value.trim() || "";
  const notes = document.getElementById("recRepeatNotes")?.value.trim() || "Recommended via Resume Lib.";

  const c = candidates.find(item => item.id === id);
  if (!c || !pos || !comp) return;

  const ruleResult = evaluateRecRepeatRules(c, comp, pos, consultant);
  if (ruleResult.blocked) {
    showAlertDialog({
      title: t("alertRuleRejected"),
      message: ruleResult.message,
      type: "danger"
    });
    return;
  }
  if (ruleResult.requiresReason && !reason) {
    showAlertDialog({
      title: t("alertNotification"),
      message: t("alertReasonRequired"),
      type: "warning"
    });
    return;
  }
  if (ruleResult.requiresManager) {
    const mgrCheck = document.getElementById("recRepeatManagerCheck");
    if (!mgrCheck?.checked) {
      showAlertDialog({
        title: t("alertNotification"),
        message: t("alertManagerApprovalRequired"),
        type: "warning"
      });
      return;
    }
  }

  const nowStr = formatTimestamp(new Date());
  c.recommendedPosition = pos;
  c.recommendedCompany = comp;
  c.entryTime = nowStr;

  if (!Array.isArray(c.recommendations)) c.recommendations = [];
  c.recommendations.unshift({
    id: `REC-${Date.now().toString().slice(-4)}`,
    company: comp,
    position: pos,
    statusCode,
    consultantName: consultant,
    timestamp: nowStr,
    reason,
    notes,
    isActive: true
  });

  addAuditLog("RECOMMEND_REPEAT", `Candidate ${c.name}`, `Recommended to ${comp} as ${pos} (Code ${statusCode})`);
  saveCandidates(candidates);
  document.getElementById("recRepeatModal")?.close();
  renderAllViews();
  showToast(`${t("msgRecSuccess")} ${c.name} -> ${comp}`);
}

function escapeCsvCell(val) {
  let str = String(val ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function exportFilteredCandidatesToCsv() {
  if (activeUser.role !== "manager" && activeUser.role !== "superadmin") {
    showAlertDialog({
      title: t("alertAccessDenied"),
      message: t("alertManagerExport"),
      type: "danger"
    });
    return;
  }

  const filtered = getFilteredCandidates();
  if (filtered.length === 0) {
    showAlertDialog({
      title: t("emptyTable"),
      message: t("alertEmptyExport"),
      type: "info"
    });
    return;
  }

  const headers = ["ID", "Candidate Name", "Nationality", "Status Code", "Gender", "Birth Date", "Age", "Education", "Language", "Years of Service", "Recommended Position", "Recommended Company", "Entry Time", "Email", "Phone"];
  const rows = filtered.map(c => [
    escapeCsvCell(c.id),
    escapeCsvCell(c.name),
    escapeCsvCell(c.nationality || ""),
    escapeCsvCell(computeCandidateBadge(c)),
    escapeCsvCell(c.gender || ""),
    escapeCsvCell(c.birthDate || ""),
    escapeCsvCell(calculateAge(c.birthDate) ?? ""),
    escapeCsvCell(c.education || ""),
    escapeCsvCell(c.language || ""),
    escapeCsvCell(c.yearsOfService ?? 0),
    escapeCsvCell(c.recommendedPosition || ""),
    escapeCsvCell(c.recommendedCompany || ""),
    escapeCsvCell(c.entryTime || ""),
    escapeCsvCell(c.email || ""),
    escapeCsvCell(c.phone || "")
  ]);

  const csvContent = "\uFEFF" + [headers.map(escapeCsvCell).join(","), ...rows.map(r => r.join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  triggerBlobDownload(blob, `Candidates_Export_${new Date().toISOString().slice(0,10)}.csv`);

  addAuditLog("EXPORT_CSV", "Resume Lib", `Exported ${filtered.length} candidates to CSV`);
  showToast(`${t("msgExportSuccess")} (${filtered.length} records)`);
}

function downloadSampleCsvTemplate() {
  const sample = [
    "Candidate Name,Nationality,Gender,Birth Date,Education,Language,Years of Service,Recommended Position,Recommended Company,Email,Phone,Summary",
    "Bagus Setiawan,Indonesia,Male,1998-05-12,undergraduate,\"Indonesian, English\",5,Fullstack Engineer,Shopee Indonesia,bagus.s@example.id,+6281299887766,Experienced web developer in Node.js and React",
    "Dewi Lestari,Indonesia,Female,1999-10-04,master,\"Indonesian, English, Chinese\",4,Product Manager,ByteDance ID,dewi.l@example.id,+6281311223344,Bilingual PM in social entertainment"
  ].join("\n");

  const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
  triggerBlobDownload(blob, "candidates_sample_template.csv");
}

function handleCsvImportSubmit(e) {
  e.preventDefault();
  const fileInput = document.getElementById("csvFileInput");
  const textInput = document.getElementById("csvPasteInput")?.value.trim();

  if (fileInput?.files?.length > 0) {
    const file = fileInput.files[0];
    const reader = new FileReader();
    reader.onload = (evt) => {
      processCsvData(evt.target.result);
    };
    reader.readAsText(file);
  } else if (textInput) {
    processCsvData(textInput);
  } else {
    showAlertDialog({
      title: t("alertNotification"),
      message: t("alertSelectCsv"),
      type: "warning"
    });
  }
}

function parseCsvLine(line) {
  const result = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      result.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

function splitCsvRecords(csvText) {
  const clean = String(csvText || "").replace(/^\uFEFF/, "");
  const records = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '"') {
      if (inQuotes && clean[i + 1] === '"') {
        cur += '""';
        i++;
      } else {
        inQuotes = !inQuotes;
        cur += ch;
      }
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      if (cur.trim().length > 0) records.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim().length > 0) records.push(cur);
  return records;
}

function processCsvData(csvText) {
  const lines = splitCsvRecords(csvText);
  if (lines.length <= 1) {
    showAlertDialog({
      title: t("alertNotification"),
      message: t("alertEmptyCsv"),
      type: "warning"
    });
    return;
  }

  let importedCount = 0;
  const failedRows = [];
  const nowStr = formatTimestamp(new Date());

  // RFC-4180 compliant CSV line parser (supports quoted commas & multi-line fields)
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    const cols = parseCsvLine(line);
    const name = cols[0];
    const nationality = cols[1] || "Indonesia";
    const gender = cols[2] || "Male";
    const birthDate = cols[3] || "1998-01-01";
    const education = cols[4] || "undergraduate";
    const language = cols[5] || "Indonesian, English";
    const parsedYears = parseFloat(cols[6]);
    const yearsOfService = Number.isFinite(parsedYears) && parsedYears >= 0 ? parsedYears : 0;
    const position = cols[7] || "";
    const company = cols[8] || "";
    const email = cols[9] || "";
    const rawPhone = String(cols[10] || "").replace(/^'(\+)/, "$1");
    const phone = sanitizePhoneInput(rawPhone);
    const summary = cols[11] || "";

    if (!name) {
      failedRows.push(`Line ${i + 1}: Name is empty`);
      continue;
    }

    const newCandId = generateUniqueCandidateId();
    const newRecord = {
      id: newCandId,
      name,
      nationality,
      gender,
      birthDate,
      education,
      language,
      yearsOfService,
      recommendedPosition: position,
      recommendedCompany: company,
      entryTime: nowStr,
      email,
      phone,
      whatsapp: phone,
      domicile: "Indonesia",
      salaryExpectation: "Negotiable",
      currentSalary: "-",
      availability: "Immediate",
      ownerId: activeUser.id,
      ownerName: activeUser.name,
      skills: position ? [position] : [],
      tags: ["Imported CSV"],
      summary,
      isUnviewed: true,
      recommendations: company && position ? [{
        id: `REC-${Date.now()}-${i}`,
        company,
        position,
        statusCode: 10,
        consultantName: activeUser.name,
        timestamp: nowStr,
        notes: "Imported via CSV.",
        isActive: true
      }] : []
    };

    candidates.unshift(newRecord);
    importedCount++;
  }

  saveCandidates(candidates);
  addAuditLog("IMPORT_CSV", "Resume Lib", `Imported ${importedCount} candidates. Failed rows: ${failedRows.length}`);
  const fileEl = document.getElementById("csvFileInput");
  const pasteEl = document.getElementById("csvPasteInput");
  if (fileEl) fileEl.value = "";
  if (pasteEl) pasteEl.value = "";
  document.getElementById("importCsvModal")?.close();
  renderAllViews();

  if (failedRows.length > 0) {
    showAlertDialog({
      title: t("dialogImportResultTitle"),
      message: t("dialogImportResultError").replace("{count}", importedCount).replace("{errorCount}", failedRows.length).replace("{errors}", failedRows.slice(0, 5).join("\n")),
      type: "warning"
    });
  } else {
    showToast(`${t("msgImportSuccess")} ${importedCount} candidates.`);
  }
}
