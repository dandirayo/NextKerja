/**
 * NextKerja - Enterprise ATS Controller (Comprehensive & Multi-Phase Implementation)
 * Menjalankan seluruh spesifikasi PRD.md:
 * - Fase 1 (P0): URL query param sync, profil kandidat multi-tab (DK-01 s.d DK-06), validasi transisi kode gagal.
 * - Fase 2 (P1): Role switcher (Super Admin, Manajer, Konsultan), Ekspor & Impor massal CSV, Notifikasi interaktif, Consultant Business.
 * - Fase 3 (P2): Visual funnel chart, Master data settings.
 */

let candidates = [];
let currentLang = "en";
let currentStageFilter = "all";
let currentView = "resumeLib";
let currentClientSubtab = "clients";
let visibleColumns = [];
let sortState = { columnId: "entryTime", direction: "descending" };
let currentPage = 1;
let pageSize = 10;
let navigationHistory = ["resumeLib"];
let activeUser = USERS[0];
let notifications = [];
let masterCompanies = [];
let masterPositions = [];
let openJobs = [];
let scheduledInterviews = [];
let systemSettings = {};
let resumeViewMode = "table";
let masterLanguages = [];
let masterCountries = [];
let selectedCandidateIds = new Set();

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });


function resolveCanonicalCompanyName(rawName) {
  const trimmed = String(rawName || "").trim();
  if (!trimmed) return "";
  const existing = (masterCompanies || []).find(c => c.toLowerCase() === trimmed.toLowerCase());
  return existing || trimmed;
}

function syncMasterDatalists() {
  const compList = document.getElementById("masterCompaniesDatalist");
  if (compList) {
    const allComps = new Map();
    (masterCompanies || []).forEach(c => {
      const tVal = String(c || "").trim();
      if (tVal && !allComps.has(tVal.toLowerCase())) allComps.set(tVal.toLowerCase(), tVal);
    });
    (openJobs || []).forEach(j => {
      const tVal = String(j.company || "").trim();
      if (tVal && !allComps.has(tVal.toLowerCase())) allComps.set(tVal.toLowerCase(), tVal);
    });
    compList.innerHTML = Array.from(allComps.values())
      .sort((a, b) => a.localeCompare(b))
      .map(c => `<option value="${escapeHtml(c)}"></option>`)
      .join("");
  }
  const posList = document.getElementById("masterPositionsDatalist");
  if (posList) {
    const allPos = new Map();
    (masterPositions || []).forEach(p => {
      const tVal = String(p || "").trim();
      if (tVal && !allPos.has(tVal.toLowerCase())) allPos.set(tVal.toLowerCase(), tVal);
    });
    posList.innerHTML = Array.from(allPos.values())
      .sort((a, b) => a.localeCompare(b))
      .map(p => `<option value="${escapeHtml(p)}"></option>`)
      .join("");
  }
}

function syncInterviewPlatformFields() {
  const platform = document.getElementById("intPlatform")?.value || "Google Meet";
  const label = document.getElementById("intMeetingLinkLabel");
  const input = document.getElementById("intMeetingLink");
  if (!input) return;
  if (platform === "Onsite Office") {
    if (label) {
      label.setAttribute("data-i18n", "lblOnsiteAddress");
      label.textContent = t("lblOnsiteAddress");
    }
    input.placeholder = "e.g. Menara Sudirman Lt. 12, Jakarta";
    if (/^https?:\/\/meet\.google\.com\/(?:nk|tt)-/i.test(input.value)) {
      input.value = "";
    }
  } else {
    if (label) {
      label.setAttribute("data-i18n", "lblMeetingUrlOrRoom");
      label.textContent = t("lblMeetingUrlOrRoom");
    }
    input.placeholder = platform === "Zoom Meeting"
      ? "https://zoom.us/j/1234567890"
      : "https://meet.google.com/xxx-xxxx-xxx";
  }
}

function syncAddUserRoleFields() {
  const roleVal = document.getElementById("newUserRole")?.value || "consultant";
  const compInput = document.getElementById("newUserClientCompany");
  if (!compInput) return;
  const isClient = roleVal === "client";
  compInput.style.display = isClient ? "" : "none";
  compInput.required = isClient;
  if (!isClient) compInput.value = "";
}

function bindFormInputSanitizers() {
  document.querySelectorAll('input[data-input-type="phone"]').forEach(inp => {
    inp.addEventListener("input", () => {
      const cleaned = sanitizePhoneInput(inp.value);
      if (inp.value !== cleaned) inp.value = cleaned;
    });
  });

  document.querySelectorAll('input[data-input-type="currency"]').forEach(inp => {
    inp.addEventListener("input", () => {
      const formatted = formatRupiahDigits(inp.value);
      if (inp.value !== formatted) inp.value = formatted;
    });
  });

  // Dynamic max birthDate (at least 17 years old)
  const dobInput = document.getElementById("addBirthDate");
  if (dobInput) {
    const maxDob = new Date();
    maxDob.setFullYear(maxDob.getFullYear() - 17);
    dobInput.max = maxDob.toISOString().slice(0, 10);
  }
}


document.addEventListener("DOMContentLoaded", () => {
  if (typeof migrateLegacyStorageKeys === "function") {
    migrateLegacyStorageKeys();
  }
  initThemeState();
  currentLang = getStoredLang();
  systemSettings = getStoredSystemSettings();
  candidates = getStoredCandidates();
  visibleColumns = getStoredVisibleColumns();
  USERS = getStoredUsers();
  const storedUser = getStoredActiveUser();
  const matchedActive = USERS.find(u => u.id === storedUser?.id && u.active !== false);
  activeUser = matchedActive || USERS.find(u => u.active !== false) || USERS[0];
  if (systemSettings.usageMode !== "multiuser") {
    const personalAdmin = USERS.find(u => u.role === "superadmin" && u.active !== false) || PERSONAL_SUPERADMIN_USER;
    activeUser = personalAdmin;
  }
  saveActiveUser(activeUser);
  notifications = getStoredNotifications();
  masterCompanies = getStoredMasterCompanies();
  masterPositions = getStoredMasterPositions();
  masterLanguages = getStoredMasterLanguages();
  masterCountries = getStoredMasterCountries();
  openJobs = getStoredOpenJobs();
  scheduledInterviews = getStoredInterviews();

  bindGlobalEvents();
  bindFormInputSanitizers();
  syncMasterDatalists();
  syncAddUserRoleFields();
  setupDialogLightDismiss();
  restoreFiltersFromUrl();
  applyTranslations();
  applyRolePermissions();
  applyUsageModeUI();
  syncColumnPresetButtons();
  renderAllViews();
  if (currentView && currentView !== "resumeLib") {
    const initialSubtab = currentClientSubtab;
    switchWorkspaceView(currentView, false);
    if (currentView === "clientList" && initialSubtab === "jobs") {
      switchClientSubtab("jobs");
    }
  }

  // Re-hydrate UI automatically when VPS PostgreSQL state finishes loading
  window.addEventListener("nextkerja:vps-hydrated", () => {
    systemSettings = getStoredSystemSettings();
    candidates = getStoredCandidates();
    visibleColumns = getStoredVisibleColumns();
    USERS = getStoredUsers();
    const sUser = getStoredActiveUser();
    activeUser = USERS.find(u => u.id === sUser?.id && u.active !== false) || USERS[0];
    notifications = getStoredNotifications();
    masterCompanies = getStoredMasterCompanies();
    masterPositions = getStoredMasterPositions();
    masterLanguages = getStoredMasterLanguages();
    masterCountries = getStoredMasterCountries();
    openJobs = getStoredOpenJobs();
    scheduledInterviews = getStoredInterviews();
    syncMasterDatalists();
    applyTranslations();
    applyRolePermissions();
    applyUsageModeUI();
    renderAllViews();
  });
});

/**
 * 1. THEME MANAGEMENT
 */
function initThemeState() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  let stored = null;
  try {
    stored = localStorage.getItem(STORAGE_KEYS.COLOR_SCHEME);
  } catch (e) {}

  const resolved = stored === "dark" ? "dark" : "light";

  if (meta) meta.content = resolved;
  document.documentElement.setAttribute("data-theme", resolved);
  syncThemeToggleUI(resolved);
}

function toggleThemeScheme() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const currentRendered = document.documentElement.getAttribute("data-theme") || "light";
  const target = currentRendered === "dark" ? "light" : "dark";

  try {
    localStorage.setItem(STORAGE_KEYS.COLOR_SCHEME, target);
    if (meta) meta.content = target;
  } catch (e) {}

  document.documentElement.setAttribute("data-theme", target);
  syncThemeToggleUI(target);
}

function syncThemeToggleUI(theme) {
  const btn = document.getElementById("themeSwitchBtn");
  if (btn) btn.setAttribute("aria-checked", theme === "dark" ? "true" : "false");
}

/**
 * 2. TRI-LINGUAL I18N
 */
function t(key) {
  const dict = I18N[currentLang] || I18N.en;
  return dict[key] || I18N.en[key] || key;
}

function getStatusName(statusCode) {
  const meta = STATUS_CODES[statusCode];
  if (!meta) return `Status ${statusCode}`;
  if (currentLang === "id") return meta.nameId || meta.nameEn;
  return meta.nameEn;
}

function setLanguage(lang) {
  if (lang !== "id" && lang !== "en") lang = "id";
  currentLang = lang;
  saveLang(lang);
  applyTranslations();
  renderAllViews();
  syncTableResponsiveLabels();
}

function applyTranslations() {
  document.documentElement.lang = currentLang;

  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.getAttribute("data-i18n");
    el.textContent = t(key);
  });

  document.querySelectorAll("[data-i18n-ph]").forEach(el => {
    const key = el.getAttribute("data-i18n-ph");
    el.placeholder = t(key);
  });

  const btnId = document.getElementById("btnLangId");
  const btnEn = document.getElementById("btnLangEn");
  if (btnId) btnId.classList.toggle("active", currentLang === "id");
  if (btnEn) btnEn.classList.toggle("active", currentLang === "en");

  const advBox = document.getElementById("advSearchBox");
  const advBtn = document.getElementById("btnToggleAdvSearch");
  const advLabel = document.getElementById("advSearchBtnLabel");
  if (advBtn && advBox) {
    const isOpen = advBox.classList.contains("open");
    advBtn.classList.toggle("is-active", isOpen);
    if (advLabel) {
      advLabel.textContent = t("btnFilter");
    }
  }
}

/**
 * 3. ROLE SWITCHER & PERMISSION ENFORCEMENT
 */
function applyUsageModeUI() {
  const mode = systemSettings?.usageMode === "multiuser" ? "multiuser" : "personal";
  const isPersonal = mode === "personal";
  const roleSelect = document.getElementById("roleSelect");
  const personalBadge = document.getElementById("personalModeBadge");
  const btnPersonal = document.getElementById("btnModePersonal");
  const btnMulti = document.getElementById("btnModeMultiUser");
  const statusText = document.getElementById("usageModeStatusText");

  if (roleSelect) roleSelect.style.display = isPersonal ? "none" : "";
  if (personalBadge) personalBadge.style.display = isPersonal ? "inline-flex" : "none";
  btnPersonal?.classList.toggle("active", isPersonal);
  btnMulti?.classList.toggle("active", !isPersonal);
  if (statusText) {
    statusText.textContent = isPersonal
      ? (currentLang === "en"
          ? "Active: Personal Mode — 1 SuperAdmin account (AUL SuperAdmin), clean header without Role Switcher."
          : "Aktif: Mode Pribadi — 1 akun SuperAdmin (AUL SuperAdmin), header bersih tanpa Role Switcher.")
      : (currentLang === "en"
          ? "Active: Multi-User RBAC Mode — Role Switcher enabled for SuperAdmin, Manager, Consultant & Client HR."
          : "Aktif: Mode Multi-User RBAC — Role Switcher aktif untuk SuperAdmin, Manager, Consultant & Client HR.");
  }
}

function setUsageMode(mode) {
  const normalized = mode === "multiuser" ? "multiuser" : "personal";
  systemSettings = { ...systemSettings, usageMode: normalized };
  saveSystemSettings(systemSettings);

  if (normalized === "personal") {
    const existingAdmin = getStoredUsers().find(u => u.role === "superadmin" && u.active !== false) || { ...PERSONAL_SUPERADMIN_USER };
    USERS = [existingAdmin];
    saveUsers(USERS);
    activeUser = existingAdmin;
    saveActiveUser(activeUser);
    applyRolePermissions();
    applyUsageModeUI();
    renderAllViews();
    showToast(t("msgModeSwitchedPersonal"));
  } else {
    let stored = getStoredUsers();
    if (stored.length <= 1) {
      const existingAdmin = stored[0] || { ...PERSONAL_SUPERADMIN_USER };
      const teamExtras = INITIAL_USERS.filter(u => u.id !== existingAdmin.id).map(u => ({ ...u }));
      stored = [existingAdmin, ...teamExtras];
      saveUsers(stored);
    }
    USERS = stored;
    applyRolePermissions();
    applyUsageModeUI();
    renderAllViews();
    showToast(t("msgModeSwitchedMultiUser"));
  }
}

function debounce(fn, wait = 200) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

function switchActiveUser(userId) {
  USERS = getStoredUsers();
  const target = USERS.find(u => u.id === userId);
  if (!target || target.active === false) {
    const userSelect = document.getElementById("roleSelect");
    if (userSelect && activeUser) userSelect.value = activeUser.id;
    if (target && target.active === false) {
      showAlertDialog({
        title: t("alertAccessDenied"),
        message: t("alertInactiveUserBlocked"),
        type: "warning"
      });
    }
    return;
  }
  activeUser = target;
  saveActiveUser(activeUser);
  clearBatchSelection();
  applyRolePermissions();
  if (activeUser.role === "client" && ["recList", "pipelineReport", "auditLogs", "settings", "interviewCalendar", "prdDocs"].includes(currentView)) {
    switchWorkspaceView("resumeLib", false);
  } else if (activeUser.role !== "superadmin" && currentView === "settings") {
    switchWorkspaceView("resumeLib", false);
  } else {
    renderAllViews();
  }
  showToast(`${t("msgRoleChanged")} ${activeUser.name} (${activeUser.roleName})`);
}

function applyRolePermissions() {
  const userSelect = document.getElementById("roleSelect");
  const userAvatar = document.getElementById("userAvatarIndicator");
  const btnExport = document.getElementById("btnExportCsv");
  const settingsMenuItem = document.getElementById("menuItemSettings");
  const addMenuItem = document.getElementById("menuItemAddCandidate");
  const dataAnalysisGroup = document.getElementById("menuGroupDataAnalysis");
  const clientBanner = document.getElementById("clientPortalBanner");
  const btnOpenAdd = document.getElementById("btnOpenAddModal");
  const btnOpenImport = document.getElementById("btnOpenImportModal");
  const btnResetDb = document.getElementById("btnResetDatabase");
  const btnPostJob = document.getElementById("btnOpenPostJobModal");
  const btnAddClientDirect = document.getElementById("btnAddClientDirect");
  const careerCompFilter = document.getElementById("careerFilterCompany");

  const isClient = activeUser.role === "client";

  if (userSelect) userSelect.value = activeUser.id;
  if (userAvatar) {
    userAvatar.textContent = activeUser.avatar;
    userAvatar.title = `${activeUser.name} - ${activeUser.roleName}`;
  }
  const userSummary = document.getElementById("userProfileSummary");
  if (userSummary) {
    userSummary.innerHTML = `
      <strong style="font-size: 13px;">${escapeHtml(activeUser.name)}</strong>
      <span style="font-size: 11.5px; font-weight: 700; color: var(--text-primary);">${escapeHtml(activeUser.roleName)}</span>
      <span style="font-size: 11px; color: var(--text-muted);">${escapeHtml(activeUser.email || "")} • Asia/Jakarta (UTC+7)</span>
    `;
  }

  // RL-23: Export to Excel/CSV only for Manager and Super Admin
  if (btnExport) {
    const canExport = activeUser.role === "manager" || activeUser.role === "superadmin";
    btnExport.style.display = canExport ? "inline-flex" : "none";
  }

  // PG-01: Settings menu & JSON Backup only for Super Admin
  if (settingsMenuItem) {
    settingsMenuItem.style.display = activeUser.role === "superadmin" ? "block" : "none";
  }
  const btnExportJson = document.getElementById("btnExportBackupJson");
  const btnImportJson = document.getElementById("btnImportBackupJson");
  if (btnExportJson) btnExportJson.style.display = isClient ? "none" : "flex";
  if (btnImportJson) btnImportJson.style.display = activeUser.role === "superadmin" ? "flex" : "none";

  // Sidebar & Mobile Nav isolation for external Client HR
  if (addMenuItem) addMenuItem.style.display = isClient ? "none" : "block";
  if (dataAnalysisGroup) dataAnalysisGroup.style.display = isClient ? "none" : "block";
  document.querySelectorAll('.submenu-item-btn[data-view="recList"], .submenu-item-btn[data-view="interviewCalendar"], .submenu-item-btn[data-view="prdDocs"]').forEach(el => {
    const li = el.closest("li") || el;
    li.style.display = isClient ? "none" : "";
  });
  document.querySelectorAll('.mobile-bottom-nav [data-view="recList"], .mobile-bottom-nav [data-view="interviewCalendar"]').forEach(el => {
    el.style.display = isClient ? "none" : "inline-flex";
  });

  if (btnResetDb) btnResetDb.style.display = isClient ? "none" : "inline-flex";
  if (btnPostJob) btnPostJob.style.display = isClient ? "none" : "inline-flex";
  if (btnAddClientDirect) btnAddClientDirect.style.display = isClient ? "none" : "inline-flex";
  if (careerCompFilter) careerCompFilter.style.display = isClient ? "none" : "";

  // Client Portal Mode (PRD Role: Klien alauda)
  if (isClient) {
    if (clientBanner) {
      clientBanner.style.display = "flex";
      clientBanner.innerHTML = `
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <span class="client-portal-tag">Client Portal</span>
          <span><strong>${escapeHtml(activeUser.clientCompany || "Client")} Portal</strong> — ${escapeHtml(activeUser.name)} (${escapeHtml(activeUser.roleName)})</span>
        </div>
        <button type="button" class="client-portal-exit-btn" data-exit-client="USR-AUL">Exit Client Portal</button>
      `;
      if (!clientBanner.dataset.delegatedBound) {
        clientBanner.dataset.delegatedBound = "1";
        clientBanner.addEventListener("click", ev => {
          const exitBtn = ev.target.closest("[data-exit-client]");
          if (exitBtn) switchActiveUser(exitBtn.getAttribute("data-exit-client"));
        });
      }
    }
    if (btnOpenAdd) btnOpenAdd.style.display = "none";
    if (btnOpenImport) btnOpenImport.style.display = "none";
  } else {
    if (clientBanner) clientBanner.style.display = "none";
    if (btnOpenAdd) btnOpenAdd.style.display = "inline-flex";
    if (btnOpenImport) btnOpenImport.style.display = "inline-flex";
  }
}

/**
 * 4. URL QUERY PARAMETER SYNC (PRD RL-07 + View Persistence)
 */
function syncFiltersToUrl() {
  try {
    const params = new URLSearchParams();
    const nameVal = document.getElementById("searchCandidateName")?.value.trim();
    const kwVal = document.getElementById("searchKeyword")?.value.trim();

    if (currentView && currentView !== "resumeLib") {
      params.set("view", currentView);
      if (currentView === "clientList" && currentClientSubtab === "jobs") {
        params.set("subtab", "jobs");
      }
    }
    if (nameVal) params.set("name", nameVal);
    if (kwVal) params.set("kw", kwVal);
    if (currentStageFilter !== "all") params.set("stage", currentStageFilter);

    const newUrl = `${window.location.pathname}${params.toString() ? "?" + params.toString() : ""}`;
    window.history.replaceState({}, "", newUrl);
  } catch (e) {}
}

function restoreFiltersFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get("view");
    const subtabParam = params.get("subtab");
    const nameParam = params.get("name");
    const kwParam = params.get("kw");
    const stageParam = params.get("stage");

    const validViews = ["resumeLib", "recList", "clientList", "pipelineReport", "auditLogs", "settings", "interviewCalendar", "prdDocs"];
    if (viewParam && validViews.includes(viewParam)) {
      currentView = viewParam;
    }
    if (subtabParam === "jobs") {
      currentClientSubtab = "jobs";
    }

    if (nameParam) {
      const el = document.getElementById("searchCandidateName");
      if (el) el.value = nameParam;
    }
    if (kwParam) {
      const el = document.getElementById("searchKeyword");
      if (el) el.value = kwParam;
    }
    if (stageParam && ["all","new","pending","pass","interview","offer","failed","entry"].includes(stageParam)) {
      currentStageFilter = stageParam;
      const stateSelect = document.getElementById("searchStateSelect");
      if (stateSelect) stateSelect.value = stageParam;
      syncStageTabsUI();
    }
  } catch (e) {}
}

/**
 * 5. GLOBAL EVENTS BINDING
 */
function closeMobileSidebar() {
  document.getElementById("appSidebar")?.classList.remove("mobile-open");
  document.getElementById("sidebarBackdrop")?.classList.remove("open");
}

function scrollTabIntoView(tabEl) {
  if (!tabEl) return;
  try {
    tabEl.scrollIntoView({ block: "nearest", inline: "nearest", container: "nearest" });
  } catch (e) {
    tabEl.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

function syncTableResponsiveLabels() {
  document.querySelectorAll(".data-table").forEach(table => {
    const headRow = table.tHead?.rows?.[0];
    if (!headRow) return;
    Array.from(headRow.cells).forEach((th, idx) => {
      const btn = th.querySelector(".sort-header-btn");
      let labelText = "";
      if (btn) {
        const span = btn.querySelector("span[data-i18n], span:not(.sort-icons):not(.sort-icon-wrap)");
        labelText = (span ? span.textContent : btn.textContent).trim();
      } else {
        const titleSpan = th.querySelector(".col-th-content > span, span[data-i18n]");
        if (titleSpan) {
          labelText = titleSpan.textContent.trim();
        } else {
          const clone = th.cloneNode(true);
          clone.querySelectorAll(".btn-hide-col, button, svg").forEach(el => el.remove());
          labelText = clone.textContent.trim();
        }
      }
      labelText = labelText.replace(/[▲▼✕×]/g, "").replace(/\s+/g, " ").trim();
      table.style.setProperty(`--label-${idx + 1}`, JSON.stringify(labelText || `Col ${idx + 1}`));
    });
  });
}


/**
 * 2B. RESIZABLE SIDEBAR (DRAGGABLE TO CENTER WITH MIN/MAX BOUNDS)
 */
function initSidebarResizer() {
  const sidebar = document.getElementById("appSidebar");
  const handle = document.getElementById("sidebarResizeHandle");
  if (!sidebar || !handle) return;

  const minWidth = 175;
  const getMaxWidth = () => Math.min(450, Math.floor(window.innerWidth * 0.45));

  // Restore saved width from localStorage
  try {
    const saved = localStorage.getItem("nextkerja_sidebar_width") || localStorage.getItem("temutalenta_sidebar_width");
    if (saved) {
      const w = parseInt(saved, 10);
      if (!isNaN(w) && w >= minWidth && w <= getMaxWidth()) {
        sidebar.style.width = `${w}px`;
      }
    }
  } catch (e) {}

  let isDragging = false;
  let startX = 0;
  let startWidth = 215;

  handle.addEventListener("mousedown", (e) => {
    isDragging = true;
    startX = e.clientX;
    startWidth = sidebar.getBoundingClientRect().width;
    sidebar.classList.add("is-resizing");
    handle.classList.add("is-dragging");
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    e.preventDefault();
  });

  window.addEventListener("mousemove", (e) => {
    if (!isDragging) return;
    const deltaX = e.clientX - startX;
    let newWidth = startWidth + deltaX;

    const maxWidth = getMaxWidth();
    if (newWidth < minWidth) newWidth = minWidth;
    if (newWidth > maxWidth) newWidth = maxWidth;

    sidebar.style.width = `${newWidth}px`;
  });

  window.addEventListener("mouseup", () => {
    if (isDragging) {
      isDragging = false;
      sidebar.classList.remove("is-resizing");
      handle.classList.remove("is-dragging");
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      const currentWidth = Math.round(sidebar.getBoundingClientRect().width);
      try {
        localStorage.setItem("nextkerja_sidebar_width", currentWidth);
      } catch (e) {}
    }
  });

  // Double-click to reset to default 215px
  handle.addEventListener("dblclick", () => {
    sidebar.style.width = "215px";
    try {
      localStorage.removeItem("nextkerja_sidebar_width");
      localStorage.removeItem("temutalenta_sidebar_width");
    } catch (e) {}
    showToast(t("msgSidebarReset"));
  });

  // Keyboard resize support for separator accessibility
  handle.setAttribute("tabindex", "0");
  handle.setAttribute("role", "separator");
  handle.setAttribute("aria-orientation", "vertical");
  handle.setAttribute("aria-label", "Resize sidebar");
  handle.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home") return;
    e.preventDefault();
    const maxWidth = getMaxWidth();
    let cur = Math.round(sidebar.getBoundingClientRect().width);
    if (e.key === "Home") cur = 215;
    else cur += (e.key === "ArrowRight" ? 16 : -16);
    cur = Math.min(maxWidth, Math.max(minWidth, cur));
    sidebar.style.width = `${cur}px`;
    try { localStorage.setItem("nextkerja_sidebar_width", cur); } catch (err) {}
    if (e.key === "Home") showToast(t("msgSidebarReset"));
  });
}

function bindGlobalEvents() {
  document.getElementById("sidebarToggleBtn")?.addEventListener("click", () => {
    const sidebar = document.getElementById("appSidebar");
    const backdrop = document.getElementById("sidebarBackdrop");
    if (window.matchMedia("(max-width: 1024px)").matches) {
      const isOpen = sidebar?.classList.toggle("mobile-open");
      backdrop?.classList.toggle("open", Boolean(isOpen));
    } else {
      sidebar?.classList.toggle("collapsed");
    }
  });

  document.getElementById("sidebarCloseBtn")?.addEventListener("click", closeMobileSidebar);
  document.getElementById("sidebarBackdrop")?.addEventListener("click", closeMobileSidebar);

  document.getElementById("mobileBottomMenuBtn")?.addEventListener("click", () => {
    document.getElementById("appSidebar")?.classList.add("mobile-open");
    document.getElementById("sidebarBackdrop")?.classList.add("open");
  });

  document.querySelectorAll(".mobile-bottom-nav [data-view]").forEach(btn => {
    btn.addEventListener("click", () => {
      const view = btn.getAttribute("data-view");
      if (view) switchWorkspaceView(view);
    });
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      closeMobileSidebar();
    }
  });

  document.querySelectorAll(".menu-group-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      btn.closest(".menu-group")?.classList.toggle("open");
    });
  });

  document.querySelectorAll(".submenu-item-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const view = btn.getAttribute("data-view");
      if (view) switchWorkspaceView(view);
    });
  });

  document.getElementById("roleSelect")?.addEventListener("change", (e) => {
    switchActiveUser(e.target.value);
  });

  document.getElementById("btnLangId")?.addEventListener("click", () => setLanguage("id"));
  document.getElementById("btnLangEn")?.addEventListener("click", () => setLanguage("en"));

  document.getElementById("themeSwitchBtn")?.addEventListener("click", toggleThemeScheme);

  // Subnav (<, Refresh, Home)
  document.getElementById("subNavBack")?.addEventListener("click", () => {
    if (navigationHistory.length > 1) {
      navigationHistory.pop();
      const prev = navigationHistory[navigationHistory.length - 1];
      switchWorkspaceView(prev, false);
    }
  });

  document.getElementById("subNavRefresh")?.addEventListener("click", () => {
    renderAllViews();
    showToast(t("msgRefreshed"));
  });

  document.getElementById("subNavHome")?.addEventListener("click", () => {
    switchWorkspaceView("resumeLib");
  });

  // Search & Filter
  document.getElementById("btnSearch")?.addEventListener("click", () => {
    currentPage = 1;
    syncFiltersToUrl();
    renderResumeTable();
  });
  document.getElementById("btnSearchAll")?.addEventListener("click", resetSearchFilters);

  document.getElementById("searchCandidateName")?.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      currentPage = 1;
      syncFiltersToUrl();
      renderResumeTable();
    }
  });
  document.getElementById("searchKeyword")?.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      currentPage = 1;
      syncFiltersToUrl();
      renderResumeTable();
    }
  });
  const debouncedFilterSearch = debounce(() => {
    currentPage = 1;
    syncFiltersToUrl();
    renderResumeTable();
  }, 200);
  document.getElementById("searchCandidateName")?.addEventListener("input", debouncedFilterSearch);
  document.getElementById("searchKeyword")?.addEventListener("input", debouncedFilterSearch);

  // Centralized delegated handler for migrated data-action buttons (CSP-safe, zero inline onclick)
  if (!document.body.dataset.globalActionBound) {
    document.body.dataset.globalActionBound = "1";
    document.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-action]");
      if (!btn) return;
      const action = btn.getAttribute("data-action");
      const arg = btn.getAttribute("data-arg");
      switch (action) {
        case "switch-view":
          if (arg) switchWorkspaceView(arg);
          break;
        case "mark-all-read":
          notifications.forEach(n => { n.read = true; });
          saveNotifications(notifications);
          renderNotifications();
          break;
        case "client-subtab":
          if (arg) switchClientSubtab(arg);
          break;
        case "set-usage-mode":
          if (arg) setUsageMode(arg);
          break;
        case "cal-view":
          if (arg) switchCalendarViewMode(arg);
          break;
        case "cal-today":
          goToTodayCalendar();
          break;
        case "cal-month":
          changeCalendarMonth(parseInt(arg || "0", 10));
          break;
        case "demo-scenario":
          runDemoScenario(parseInt(arg || "0", 10));
          break;
        case "reset-demo-data":
          resetAllDemoData();
          break;
        case "print-page":
          window.print();
          break;
      }
    });
  }
  document.getElementById("searchStateSelect")?.addEventListener("change", e => {
    currentStageFilter = e.target.value;
    currentPage = 1;
    clearBatchSelection();
    syncStageTabsUI();
    syncFiltersToUrl();
    renderResumeTable();
  });

  document.getElementById("btnToggleAdvSearch")?.addEventListener("click", () => {
    const box = document.getElementById("advSearchBox");
    if (box) {
      box.classList.toggle("open");
      applyTranslations();
    }
  });

  ["advNationality", "advGender", "advMinAge", "advMaxAge", "advEducation", "advMinService", "advMaxService", "advPosition", "advDateFrom", "advDateTo", "advLanguage", "advCompany", "advOwner", "advArchiveMode"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => {
      currentPage = 1;
      renderResumeTable();
    });
    if (el.tagName === "SELECT") {
      el.addEventListener("change", () => {
        currentPage = 1;
        renderResumeTable();
      });
    }
  });

  document.getElementById("btnResetDatabase")?.addEventListener("click", async () => {
    if (activeUser.role === "client") return;
    const ok = await showConfirmDialog({
      title: t("confirmResetDbTitle"),
      message: t("confirmResetDbMsg"),
      confirmText: t("btnConfirm"),
      cancelText: t("btnCancel"),
      type: "danger"
    });
    if (!ok) return;
    localStorage.removeItem(STORAGE_KEYS.CANDIDATES);
    candidates = getStoredCandidates();
    clearBatchSelection();
    resetSearchFilters();
    currentPage = 1;
    renderAllViews();
    showToast(t("msgResetDone"));
  });

  // Add Candidate
  document.getElementById("btnOpenAddModal")?.addEventListener("click", openAddCandidateModal);

  // Export & Import CSV (RL-22, RL-23)
  document.getElementById("btnExportCsv")?.addEventListener("click", exportFilteredCandidatesToCsv);
  document.getElementById("btnOpenImportModal")?.addEventListener("click", () => {
    if (activeUser.role === "client") {
      showAlertDialog({ title: t("alertAccessDenied"), message: t("alertSuperAdminOnly"), type: "warning" });
      return;
    }
    document.getElementById("importCsvModal")?.showModal();
  });
  document.getElementById("btnDownloadSampleCsv")?.addEventListener("click", downloadSampleCsvTemplate);
  document.getElementById("formImportCsv")?.addEventListener("submit", handleCsvImportSubmit);

  // Notifications Bell Popover
  const notifBtn = document.getElementById("notifBellBtn");
  const notifDropdown = document.getElementById("notifDropdown");
  if (notifBtn && notifDropdown) {
    notifBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      notifDropdown.classList.toggle("open");
    });
    document.addEventListener("click", (e) => {
      if (!notifDropdown.contains(e.target) && !notifBtn.contains(e.target)) {
        notifDropdown.classList.remove("open");
      }
    });
  }

  // 8 Stage Tabs
  document.querySelectorAll(".stage-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      currentStageFilter = tab.getAttribute("data-stage") || "all";
      currentPage = 1;
      clearBatchSelection();
      const stateSelect = document.getElementById("searchStateSelect");
      if (stateSelect) stateSelect.value = currentStageFilter;
      syncStageTabsUI();
      syncFiltersToUrl();
      renderResumeTable();
      scrollTabIntoView(tab);
    });
  });

  // Columns Selector
  const colTrigger = document.getElementById("colSelectorTrigger");
  const colMenu = document.getElementById("colDropdownMenu");
  if (colTrigger && colMenu) {
    colTrigger.addEventListener("click", e => {
      e.stopPropagation();
      colMenu.classList.toggle("open");
    });
    document.addEventListener("click", e => {
      if (!colMenu.contains(e.target) && !colTrigger.contains(e.target)) {
        colMenu.classList.remove("open");
      }
    });
  }

  // Column Preset Buttons (Ringkas & Lengkap)
  document.getElementById("btnPresetSimple")?.addEventListener("click", () => {
    applyColumnPreset("simple");
  });
  document.getElementById("btnPresetAll")?.addEventListener("click", () => {
    applyColumnPreset("full");
  });

  // Pagination
  document.getElementById("pageSizeSelect")?.addEventListener("change", e => {
    pageSize = parseInt(e.target.value, 10) || 10;
    currentPage = 1;
    renderResumeTable();
  });
  document.getElementById("btnPrevPage")?.addEventListener("click", () => {
    if (currentPage > 1) {
      currentPage--;
      renderResumeTable();
    }
  });
  document.getElementById("btnNextPage")?.addEventListener("click", () => {
    const totalFiltered = getFilteredCandidates().length;
    const maxPages = Math.ceil(totalFiltered / pageSize) || 1;
    if (currentPage < maxPages) {
      currentPage++;
      renderResumeTable();
    }
  });

  // Forms & Modals
  document.getElementById("btnOpenDemoGuide")?.addEventListener("click", () => {
    document.getElementById("demoGuideModal")?.showModal();
  });

  // Consultant Business Tab Pills & Filters (CB-01, CB-02, CB-03)
  document.getElementById("tabBtnCbRecs")?.addEventListener("click", e => {
    switchCbTab("recs");
    scrollTabIntoView(e.currentTarget);
  });
  document.getElementById("tabBtnCbLeaderboard")?.addEventListener("click", e => {
    switchCbTab("leaderboard");
    scrollTabIntoView(e.currentTarget);
  });
  document.getElementById("tabBtnCbWarranty")?.addEventListener("click", e => {
    switchCbTab("warranty");
    scrollTabIntoView(e.currentTarget);
  });
  document.getElementById("cbFilterConsultant")?.addEventListener("change", renderConsultantBusinessHub);
  document.getElementById("cbFilterCompany")?.addEventListener("change", renderConsultantBusinessHub);
  document.getElementById("cbFilterStatus")?.addEventListener("change", renderConsultantBusinessHub);

  // Analytics Date Filter & Export (DA-01, DA-05)
  document.getElementById("analyticsDateRange")?.addEventListener("change", renderAdvancedAnalytics);
  document.getElementById("btnExportAnalytics")?.addEventListener("click", exportAnalyticsCsv);

  // Fase 4: Career Portal, Interview Scheduler, Offer Letter & CV Parser
  initCvUploadAndParserHandlers();
  document.getElementById("btnRunCvParser")?.addEventListener("click", handleRunCvParser);
  document.getElementById("careerFilterCompany")?.addEventListener("change", renderCareerPortal);
  document.getElementById("careerSearchQuery")?.addEventListener("input", renderCareerPortal);
  document.getElementById("clientDirSearchInput")?.addEventListener("input", renderClientCompaniesView);
  document.getElementById("btnAddClientDirect")?.addEventListener("click", openAddClientDirectDialog);
  document.getElementById("newUserRole")?.addEventListener("change", syncAddUserRoleFields);
  document.getElementById("intPlatform")?.addEventListener("change", syncInterviewPlatformFields);
  document.getElementById("btnOpenScheduleModal")?.addEventListener("click", () => openScheduleInterviewModal());
  document.getElementById("formScheduleInterview")?.addEventListener("submit", handleScheduleInterviewSubmit);
  document.getElementById("formApplyJob")?.addEventListener("submit", handleApplyJobSubmit);
  document.getElementById("intCandidateSelect")?.addEventListener("change", handleIntCandidateChange);
  document.getElementById("btnSendOfferCandidate")?.addEventListener("click", handleSendOfferClick);

  // Fase 5: Kanban Toggle, E-Sign Code 31, Post Job Order, System Settings & JSON Backup
  document.getElementById("btnViewTable")?.addEventListener("click", () => switchResumeViewMode("table"));
  document.getElementById("btnViewKanban")?.addEventListener("click", () => switchResumeViewMode("kanban"));
  document.getElementById("headerKanbanToggleBtn")?.addEventListener("click", () => {
    if (currentView !== "resumeLib") switchWorkspaceView("resumeLib");
    switchResumeViewMode(resumeViewMode === "table" ? "kanban" : "table");
  });
  document.getElementById("btnAcceptOfferEsign")?.addEventListener("click", handleAcceptOfferEsign);
  document.getElementById("btnOpenPostJobModal")?.addEventListener("click", () => {
    document.getElementById("postJobModal")?.showModal();
  });
  document.getElementById("formPostJob")?.addEventListener("submit", handlePostJobSubmit);
  document.getElementById("formEditJob")?.addEventListener("submit", handleEditJobSubmit);
  document.getElementById("btnDeleteJob")?.addEventListener("click", handleDeleteJob);
  initSidebarResizer();
  document.getElementById("btnSaveSystemSettings")?.addEventListener("click", handleSaveSystemSettings);

  // Fase 6: Master Dictionaries, Batch Actions & Candidate Outreach Hub
  document.getElementById("formAddMasterLanguage")?.addEventListener("submit", handleAddMasterLanguage);
  document.getElementById("formAddMasterCountry")?.addEventListener("submit", handleAddMasterCountry);
  document.getElementById("btnBatchRecommend")?.addEventListener("click", handleBatchRecommend);
  document.getElementById("btnBatchTag")?.addEventListener("click", handleBatchTag);
  document.getElementById("btnBatchArchive")?.addEventListener("click", handleBatchArchive);
  document.getElementById("btnBatchClear")?.addEventListener("click", clearBatchSelection);
  document.getElementById("outreachTemplateSelect")?.addEventListener("change", refreshOutreachMessageDraft);
  document.getElementById("btnCopyOutreach")?.addEventListener("click", copyOutreachDraft);
  document.getElementById("outreachMessageText")?.addEventListener("input", syncOutreachLinks);

  // User Avatar Profile Popover & JSON Backup / Restore
  const avatarBtn = document.getElementById("userAvatarIndicator");
  const profileDrop = document.getElementById("userProfileDropdown");
  if (avatarBtn && profileDrop) {
    avatarBtn.addEventListener("click", e => {
      e.stopPropagation();
      profileDrop.classList.toggle("open");
    });
    document.addEventListener("click", e => {
      if (!profileDrop.contains(e.target) && !avatarBtn.contains(e.target)) {
        profileDrop.classList.remove("open");
      }
    });
  }
  document.getElementById("btnExportBackupJson")?.addEventListener("click", exportFullDatabaseJson);
  document.getElementById("btnImportBackupJson")?.addEventListener("click", () => {
    document.getElementById("restoreJsonFileInput")?.click();
  });
  document.getElementById("restoreJsonFileInput")?.addEventListener("change", e => {
    const file = e.target.files?.[0];
    if (file) importFullDatabaseJson(file);
    e.target.value = "";
  });
  document.getElementById("btnQuickResetPassword")?.addEventListener("click", () => {
    document.getElementById("userProfileDropdown")?.classList.remove("open");
    resetUserPassword(activeUser.id);
  });

  // Forms
  document.getElementById("formRecRepeat")?.addEventListener("submit", handleRecRepeatSubmit);
  document.getElementById("formAddCandidate")?.addEventListener("submit", handleAddCandidateSubmit);
  document.getElementById("formAddMasterCompany")?.addEventListener("submit", handleAddMasterCompany);
  document.getElementById("formAddMasterPosition")?.addEventListener("submit", handleAddMasterPosition);
  document.getElementById("formAddUser")?.addEventListener("submit", handleAddUser);
}

/**
 * OPEN ADD CANDIDATE MODAL & DEMO DATA HELPERS (Top-level scope)
 */
function formatEducationLabel(education, educationStatus = "graduated") {
  const key = String(education || "").trim().toLowerCase();
  const labelMap = {
    diploma: t("optDiploma") || "Diploma (D3 / D4)",
    undergraduate: t("optUndergraduate") || "Sarjana (S1)",
    master: t("optMaster") || "Magister (S2)",
    doctorate: t("optDoctorate") || "Doktor (S3)"
  };
  const base = labelMap[key] || education || "-";
  if (educationStatus === "in_progress" && base !== "-") {
    return `${base} • On Progress`;
  }
  return base;
}

function openAddCandidateModal() {
  if (activeUser && activeUser.role === "client") {
    showAlertDialog({
      title: t("alertAccessDenied"),
      message: t("alertSuperAdminOnly"),
      type: "warning"
    });
    return;
  }
  document.getElementById("formAddCandidate")?.reset();
  populateCompanyAndPositionSelects("addCompanySelect", "addPositionSelect", { allowEmptyCompany: true });
  resetCvUploadUi("add");
  document.getElementById("addCandidateModal")?.showModal();
}
window.openAddCandidateModal = openAddCandidateModal;

function loadDemoCandidates() {
  if (typeof PRESET_DEMO_CANDIDATES !== "undefined" && Array.isArray(PRESET_DEMO_CANDIDATES)) {
    candidates = JSON.parse(JSON.stringify(PRESET_DEMO_CANDIDATES));
    saveCandidates(candidates);
    if (!masterCompanies.length && typeof PRESET_DEMO_COMPANIES !== "undefined") {
      masterCompanies = [...PRESET_DEMO_COMPANIES];
      saveMasterCompanies(masterCompanies);
    }
    if (!masterPositions.length && typeof PRESET_DEMO_POSITIONS !== "undefined") {
      masterPositions = [...PRESET_DEMO_POSITIONS];
      saveMasterPositions(masterPositions);
    }
    if (!openJobs.length && typeof PRESET_DEMO_OPEN_JOBS !== "undefined") {
      openJobs = JSON.parse(JSON.stringify(PRESET_DEMO_OPEN_JOBS));
      saveOpenJobs(openJobs);
    }
    if (!masterLanguages.length && typeof PRESET_DEMO_LANGUAGES !== "undefined") {
      masterLanguages = [...PRESET_DEMO_LANGUAGES];
      saveMasterLanguages(masterLanguages);
    }
    if (!masterCountries.length && typeof PRESET_DEMO_COUNTRIES !== "undefined") {
      masterCountries = [...PRESET_DEMO_COUNTRIES];
      saveMasterCountries(masterCountries);
    }
    syncMasterDatalists();
    currentPage = 1;
    renderAllViews();
    showToast(t("msgDemoLoaded"));
  }
}
window.loadDemoCandidates = loadDemoCandidates;

function switchWorkspaceView(viewId, pushHistory = true) {
  if (viewId === "addCandidateModalTrigger") {
    openAddCandidateModal();
    return;
  }

  // Enforce Role-Based Access Guards on Workspace Views
  if (viewId === "settings" && activeUser.role !== "superadmin") {
    showAlertDialog({
      title: t("alertAccessDenied"),
      message: t("alertSuperAdminOnly"),
      type: "danger"
    });
    viewId = "resumeLib";
  }
  if (activeUser.role === "client" && ["recList", "pipelineReport", "auditLogs", "settings", "interviewCalendar", "prdDocs"].includes(viewId)) {
    viewId = "resumeLib";
  }

  // Combined view: Career Portal is now integrated inside Perusahaan Klien (jobs sub-tab)
  if (viewId === "careerPortal") {
    currentClientSubtab = "jobs";
    switchWorkspaceView("clientList", pushHistory);
    switchClientSubtab("jobs");
    return;
  }

  currentView = viewId;
  if (pushHistory && navigationHistory[navigationHistory.length - 1] !== viewId) {
    navigationHistory.push(viewId);
  }

  // Update nav active pill immediately for instant tactile response
  document.querySelectorAll(".submenu-item-btn").forEach(btn => {
    btn.classList.toggle("active", btn.getAttribute("data-view") === viewId);
  });
  document.querySelectorAll(".mobile-bottom-nav [data-view]").forEach(btn => {
    const bView = btn.getAttribute("data-view");
    const isActive = bView === viewId || (viewId === "clientList" && bView === "careerPortal");
    btn.classList.toggle("active", isActive);
  });

  syncFiltersToUrl();

  const applyViewChange = () => {
    document.querySelectorAll(".workspace-panel").forEach(panel => {
      panel.classList.toggle("active", panel.id === `panel-${viewId}`);
    });

    closeMobileSidebar();
    renderAllViews();
  };

  if (document.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    try {
      const transition = document.startViewTransition(() => applyViewChange());
      transition.ready?.catch(() => {});
      transition.updateCallbackDone?.catch(() => {});
      transition.finished?.catch(() => {});
    } catch (e) {
      applyViewChange();
    }
  } else {
    applyViewChange();
  }
}

/**
 * Sub-tab switcher inside Perusahaan Klien (combines Client Companies & Career Portal)
 */
function switchClientSubtab(tab) {
  const isJobs = tab === "jobs";
  currentClientSubtab = isJobs ? "jobs" : "clients";
  const btnClients = document.getElementById("tabBtnClientOverview");
  const btnJobs = document.getElementById("tabBtnClientJobs");
  const paneClients = document.getElementById("subpane-clientOverview");
  const paneJobs = document.getElementById("subpane-clientJobs");

  if (btnClients) btnClients.classList.toggle("active", !isJobs);
  if (btnJobs) btnJobs.classList.toggle("active", isJobs);
  if (paneClients) {
    paneClients.classList.toggle("active", !isJobs);
    paneClients.style.display = isJobs ? "none" : "block";
  }
  if (paneJobs) {
    paneJobs.classList.toggle("active", isJobs);
    paneJobs.style.display = isJobs ? "block" : "none";
  }

  syncFiltersToUrl();

  if (isJobs) {
    renderCareerPortal();
  } else {
    renderClientCompaniesView();
  }
}
window.switchClientSubtab = switchClientSubtab;

function syncStageTabsUI() {
  document.querySelectorAll(".stage-tab").forEach(tab => {
    const isActive = tab.getAttribute("data-stage") === currentStageFilter;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", isActive ? "true" : "false");
  });
}

function resetSearchFilters() {
  const ids = ["searchCandidateName", "searchKeyword", "advMinAge", "advMaxAge", "advMinService", "advMaxService", "advPosition", "advDateFrom", "advDateTo", "advNationality", "advLanguage", "advCompany"];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });

  const stateSelect = document.getElementById("searchStateSelect");
  const advGender = document.getElementById("advGender");
  const advEdu = document.getElementById("advEducation");
  const advOwner = document.getElementById("advOwner");
  const advArchive = document.getElementById("advArchiveMode");

  if (stateSelect) stateSelect.value = "all";
  if (advGender) advGender.value = "all";
  if (advEdu) advEdu.value = "all";
  if (advOwner) advOwner.value = "all";
  if (advArchive) advArchive.value = "active";

  currentStageFilter = "all";
  currentPage = 1;
  clearBatchSelection();
  syncStageTabsUI();
  syncFiltersToUrl();
  renderResumeTable();
}

/**
 * 6. COLUMN SELECTOR & TABLE RENDERING (Simple & Full Presets, Granular Toggle & Direct Dismiss)
 */
function syncColumnPresetButtons() {
  const btnSimple = document.getElementById("btnPresetSimple");
  const btnAll = document.getElementById("btnPresetAll");
  if (!btnSimple || !btnAll) return;
  const isSimple = visibleColumns.length === SIMPLE_COLUMNS.length &&
    SIMPLE_COLUMNS.every(id => visibleColumns.includes(id));
  const isAll = visibleColumns.length === ALL_COLUMNS.length;
  btnSimple.classList.toggle("active", isSimple);
  btnAll.classList.toggle("active", isAll);
}

function applyColumnPreset(presetName) {
  if (presetName === "simple") {
    visibleColumns = [...SIMPLE_COLUMNS];
    showToast(t("msgPresetSimpleApplied"));
  } else if (presetName === "full") {
    visibleColumns = ALL_COLUMNS.map(c => c.id);
    showToast(t("msgPresetAllApplied"));
  }
  saveVisibleColumns(visibleColumns);
  syncColumnPresetButtons();
  renderColumnSelector();
  renderResumeTable();
}

function hideColumn(colId) {
  if (colId === "candidate") return; // Locked / mandatory column
  const colDef = ALL_COLUMNS.find(c => c.id === colId);
  visibleColumns = visibleColumns.filter(id => id !== colId);
  saveVisibleColumns(visibleColumns);
  syncColumnPresetButtons();
  renderColumnSelector();
  renderResumeTable();
  if (colDef) {
    showToast(t("msgColHidden").replace("{col}", t(colDef.key)));
  }
}

function renderColumnSelector() {
  const menu = document.getElementById("colDropdownMenu");
  const countTag = document.getElementById("colExtraCountTag");
  if (!menu) return;

  const extraCount = Math.max(0, visibleColumns.length - 1);
  if (countTag) countTag.textContent = `+ ${extraCount}`;

  syncColumnPresetButtons();

  menu.innerHTML = `
    <div class="col-dropdown-header">
      <div class="col-dropdown-title">${t("lblDisplayCols")}</div>
      <div class="col-dropdown-actions">
        <button type="button" class="col-dropdown-action-btn" id="colMenuBtnSimple">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="15" y2="18"/></svg>
          <span>${t("btnPresetSimple")}</span>
        </button>
        <button type="button" class="col-dropdown-action-btn" id="colMenuBtnAll">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
          <span>${t("btnPresetAll")}</span>
        </button>
      </div>
    </div>
    <div class="col-dropdown-list">
      ${ALL_COLUMNS.map(col => {
        const checked = visibleColumns.includes(col.id) ? "checked" : "";
        const disabled = col.locked ? "disabled" : "";
        const lockedClass = col.locked ? "locked" : "";
        return `
          <label class="col-check-item ${lockedClass}">
            <div class="col-check-left">
              <input type="checkbox" value="${col.id}" ${checked} ${disabled}>
              <span>${t(col.key)}</span>
            </div>
            ${col.locked ? `<span class="col-check-badge">${t("colLocked")}</span>` : ""}
          </label>
        `;
      }).join("")}
    </div>
    <div class="col-dropdown-footer">
      <span><strong>${visibleColumns.length}</strong> / ${ALL_COLUMNS.length} ${t("lblColsActive")}</span>
      <button type="button" class="col-dropdown-action-btn" id="colMenuBtnClose">✕</button>
    </div>
  `;

  menu.querySelector("#colMenuBtnSimple")?.addEventListener("click", e => {
    e.stopPropagation();
    applyColumnPreset("simple");
  });
  menu.querySelector("#colMenuBtnAll")?.addEventListener("click", e => {
    e.stopPropagation();
    applyColumnPreset("full");
  });
  menu.querySelector("#colMenuBtnClose")?.addEventListener("click", e => {
    e.stopPropagation();
    menu.classList.remove("open");
  });

  menu.querySelectorAll('input[type="checkbox"]').forEach(cb => {
    cb.addEventListener("change", () => {
      const colId = cb.value;
      if (cb.checked) {
        if (!visibleColumns.includes(colId)) visibleColumns.push(colId);
      } else {
        visibleColumns = visibleColumns.filter(id => id !== colId);
      }
      saveVisibleColumns(visibleColumns);
      syncColumnPresetButtons();
      renderColumnSelector();
      renderResumeTable();
    });
  });
}

function getFilteredCandidates() {
  const nameQ = (document.getElementById("searchCandidateName")?.value || "").toLowerCase().trim();
  const kwQ = (document.getElementById("searchKeyword")?.value || "").toLowerCase().trim();
  const natQ = (document.getElementById("advNationality")?.value || "").toLowerCase().trim();
  const genderQ = document.getElementById("advGender")?.value || "all";
  const minAge = parseInt(document.getElementById("advMinAge")?.value || "0", 10);
  const maxAge = parseInt(document.getElementById("advMaxAge")?.value || "999", 10);
  const eduQ = document.getElementById("advEducation")?.value || "all";
  const minService = parseFloat(document.getElementById("advMinService")?.value || "0");
  const maxServiceRaw = document.getElementById("advMaxService")?.value;
  const maxService = maxServiceRaw !== undefined && maxServiceRaw !== "" ? parseFloat(maxServiceRaw) : 999;
  const posQ = (document.getElementById("advPosition")?.value || "").toLowerCase().trim();
  const dateFrom = document.getElementById("advDateFrom")?.value || "";
  const dateTo = document.getElementById("advDateTo")?.value || "";
  const langQ = (document.getElementById("advLanguage")?.value || "").toLowerCase().trim();
  const compQ = (document.getElementById("advCompany")?.value || "").toLowerCase().trim();
  const ownerQ = document.getElementById("advOwner")?.value || "all";
  const archiveMode = document.getElementById("advArchiveMode")?.value || "active";

  return candidates.filter(c => {
    const isArchived = Boolean(c.isDeleted);
    if (archiveMode === "active" && isArchived) return false;
    if (archiveMode === "archived" && !isArchived) return false;

    const badgeCode = computeCandidateBadge(c);
    const candidateStageTab = getStageTabForCode(badgeCode);
    const calculatedAge = calculateAge(c.birthDate);

    const matchName = !nameQ || String(c.name || "").toLowerCase().includes(nameQ);
    const matchKw =
      !kwQ ||
      (c.recommendedPosition || "").toLowerCase().includes(kwQ) ||
      (c.recommendedCompany || "").toLowerCase().includes(kwQ) ||
      (c.language || "").toLowerCase().includes(kwQ) ||
      (c.education || "").toLowerCase().includes(kwQ) ||
      (c.skills && c.skills.some(s => String(s || "").toLowerCase().includes(kwQ))) ||
      (c.tags && c.tags.some(tg => String(tg || "").toLowerCase().includes(kwQ))) ||
      (c.summary && c.summary.toLowerCase().includes(kwQ));

    const matchStage = currentStageFilter === "all" || candidateStageTab === currentStageFilter;
    const matchNat = !natQ || (c.nationality || "").toLowerCase().includes(natQ);
    const matchGender = genderQ === "all" || c.gender === genderQ;
    const hasAgeBounds = !isNaN(minAge) || !isNaN(maxAge);
    const matchAge = calculatedAge === null
      ? !hasAgeBounds
      : (calculatedAge >= (isNaN(minAge) ? 0 : minAge) && calculatedAge <= (isNaN(maxAge) ? 999 : maxAge));
    const matchEdu = eduQ === "all" || c.education === eduQ;
    const hasServiceBounds = !isNaN(minService) || !isNaN(maxService);
    const svcVal = Number(c.yearsOfService);
    const matchService = Number.isNaN(svcVal)
      ? !hasServiceBounds
      : (svcVal >= (isNaN(minService) ? 0 : minService) && svcVal <= (isNaN(maxService) ? 999 : maxService));
    const matchPos =
      !posQ ||
      (c.recommendedPosition || "").toLowerCase().includes(posQ) ||
      (c.recommendations || []).some(r => (r.position || "").toLowerCase().includes(posQ));
    const entryDay = (c.entryTime || "").split(" ")[0];
    const matchDateFrom = !dateFrom || (entryDay && entryDay >= dateFrom);
    const matchDateTo = !dateTo || (entryDay && entryDay <= dateTo);
    const matchLang = !langQ || (c.language || "").toLowerCase().includes(langQ);
    const matchComp =
      !compQ ||
      (c.recommendedCompany || "").toLowerCase().includes(compQ) ||
      (c.recommendations || []).some(r => (r.company || "").toLowerCase().includes(compQ));
    const matchOwner = ownerQ === "all" || (c.ownerName || "Rina Wijaya") === ownerQ;

    // Client Portal: Only show candidates recommended to clientCompany
    let matchClient = true;
    if (activeUser.role === "client" && activeUser.clientCompany) {
      matchClient = (c.recommendations || []).some(r => String(r.company || "").toLowerCase() === activeUser.clientCompany.toLowerCase()) ||
                    (c.recommendedCompany || "").toLowerCase() === activeUser.clientCompany.toLowerCase();
    }

    return matchName && matchKw && matchStage && matchNat && matchGender && matchAge && matchEdu && matchService && matchPos && matchDateFrom && matchDateTo && matchLang && matchComp && matchOwner && matchClient;
  });
}

function updateActiveFilterBadge() {
  const badge = document.getElementById("advFilterActiveBadge");
  const advBtn = document.getElementById("btnToggleAdvSearch");
  if (!badge) return;

  let activeCount = 0;
  const textIds = ["advNationality", "advMinAge", "advMaxAge", "advMinService", "advMaxService", "advPosition", "advDateFrom", "advDateTo", "advLanguage", "advCompany"];
  textIds.forEach(id => {
    if ((document.getElementById(id)?.value || "").trim()) activeCount++;
  });
  ["advGender", "advEducation", "advOwner"].forEach(id => {
    const v = document.getElementById(id)?.value;
    if (v && v !== "all") activeCount++;
  });
  const arch = document.getElementById("advArchiveMode")?.value;
  if (arch && arch !== "active") activeCount++;

  badge.textContent = String(activeCount);
  badge.style.display = activeCount > 0 ? "inline-flex" : "none";
  if (advBtn) {
    const advBox = document.getElementById("advSearchBox");
    advBtn.classList.toggle("is-active", activeCount > 0 || Boolean(advBox?.classList.contains("open")));
  }
}

function updateStageTabCounts() {
  const archiveMode = document.getElementById("advArchiveMode")?.value || "active";
  const isClientRole = activeUser.role === "client" && activeUser.clientCompany;
  const counts = { all: 0, new: 0, pending: 0, pass: 0, interview: 0, offer: 0, failed: 0, entry: 0 };

  (candidates || []).forEach(c => {
    const isArchived = Boolean(c.isDeleted);
    if (archiveMode === "active" && isArchived) return;
    if (archiveMode === "archived" && !isArchived) return;
    if (isClientRole) {
      const matchClient = (c.recommendations || []).some(r => r.company.toLowerCase() === activeUser.clientCompany.toLowerCase()) ||
                          (c.recommendedCompany || "").toLowerCase() === activeUser.clientCompany.toLowerCase();
      if (!matchClient) return;
    }
    counts.all++;
    const tab = getStageTabForCode(computeCandidateBadge(c));
    if (counts[tab] !== undefined) counts[tab]++;
  });

  document.querySelectorAll(".stage-count[data-stage-count]").forEach(el => {
    const key = el.getAttribute("data-stage-count");
    const val = counts[key] ?? 0;
    el.textContent = String(val);
    el.style.display = (key === "all" || val > 0) ? "inline-flex" : "none";
  });
}

function renderResumeTable() {
  const theadRow = document.getElementById("resumeTableHeadRow");
  const tbody = document.getElementById("resumeTableBody");
  const tableEl = document.getElementById("resumeDataTable");
  const footerCount = document.getElementById("tableFooterCount");
  const pageIndicator = document.getElementById("tablePageIndicator");
  const prevBtn = document.getElementById("btnPrevPage");
  const nextBtn = document.getElementById("btnNextPage");
  if (!theadRow || !tbody) return;

  updateStageTabCounts();
  updateActiveFilterBadge();

  const activeCols = ALL_COLUMNS.filter(c => visibleColumns.includes(c.id));
  if (tableEl) {
    tableEl.classList.toggle("data-table--simple", activeCols.length <= 6);
  }

  const sortableCols = {
    candidate: "string",
    nationality: "string",
    status: "number",
    age: "number",
    education: "string",
    yearsOfService: "number",
    entryTime: "string"
  };

  theadRow.innerHTML = activeCols.map(col => {
    const sortType = sortableCols[col.id];
    const isSorted = sortState.columnId === col.id;
    const ariaSortAttr = isSorted ? ` aria-sort="${sortState.direction}"` : "";

    if (col.id === "candidate") {
      return `
        <th scope="col" data-col-id="${col.id}" data-type="${sortType}"${ariaSortAttr}>
          <div style="display: flex; align-items: center; justify-content: center; gap: 4px; padding-inline-start: 6px;">
            <input type="checkbox" id="selectAllCandidatesCb" aria-label="Select all visible candidates" title="Select all visible candidates">
            <button type="button" class="sort-header-btn" data-sort-col="${col.id}">
              <span>${t(col.key)}</span>
              <span class="sort-icon-wrap" aria-hidden="true">
                <svg class="sort-icon-svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path class="sort-svg-up" d="m7 9 5-5 5 5"/>
                  <path class="sort-svg-down" d="m7 15 5 5 5-5"/>
                </svg>
              </span>
            </button>
          </div>
        </th>
      `;
    }
    if (sortType) {
      return `
        <th scope="col" data-col-id="${col.id}" data-type="${sortType}"${ariaSortAttr} class="col-th-interactive">
          <div class="col-th-content">
            <button type="button" class="sort-header-btn" data-sort-col="${col.id}">
              <span>${t(col.key)}</span>
              <span class="sort-icon-wrap" aria-hidden="true">
                <svg class="sort-icon-svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path class="sort-svg-up" d="m7 9 5-5 5 5"/>
                  <path class="sort-svg-down" d="m7 15 5 5 5-5"/>
                </svg>
              </span>
            </button>
            <button type="button" class="btn-hide-col" data-hide-col="${col.id}" title="${t('tipHideCol')}: ${t(col.key)}" aria-label="${t('tipHideCol')}: ${t(col.key)}">✕</button>
          </div>
        </th>
      `;
    }
    return `
      <th scope="col" data-col-id="${col.id}" class="col-th-interactive">
        <div class="col-th-content" style="padding: 8px 10px; font-weight: 700; font-size: 11px; text-transform: uppercase; color: var(--text-secondary);">
          <span>${t(col.key)}</span>
          <button type="button" class="btn-hide-col" data-hide-col="${col.id}" title="${t('tipHideCol')}: ${t(col.key)}" aria-label="${t('tipHideCol')}: ${t(col.key)}">✕</button>
        </div>
      </th>
    `;
  }).join("");

  theadRow.querySelectorAll(".sort-header-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const colId = btn.getAttribute("data-sort-col");
      handleColumnSort(colId, btn);
    });
  });

  theadRow.querySelectorAll(".btn-hide-col").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const colId = btn.getAttribute("data-hide-col");
      if (colId) hideColumn(colId);
    });
  });

  const filtered = getFilteredCandidates();

  const factor = sortState.direction === "ascending" ? 1 : -1;
  const sortType = sortableCols[sortState.columnId] || "string";
  filtered.sort((a, b) => {
    const valA = getRawSortValue(a, sortState.columnId);
    const valB = getRawSortValue(b, sortState.columnId);
    return factor * (sortType === "number" ? valA - valB : collator.compare(String(valA), String(valB)));
  });

  const totalRecords = filtered.length;
  const totalPages = Math.ceil(totalRecords / pageSize) || 1;
  if (currentPage > totalPages) currentPage = totalPages;

  const startIndex = (currentPage - 1) * pageSize;
  const pagedRecords = filtered.slice(startIndex, startIndex + pageSize);

  if (footerCount) {
    footerCount.textContent = `${t("lblShowing")} ${pagedRecords.length > 0 ? startIndex + 1 : 0} - ${startIndex + pagedRecords.length} ${t("lblOf")} ${totalRecords} ${t("lblRecords")}`;
  }
  if (pageIndicator) {
    pageIndicator.textContent = `${currentPage} / ${totalPages}`;
  }
  if (prevBtn) prevBtn.disabled = currentPage <= 1;
  if (nextBtn) nextBtn.disabled = currentPage >= totalPages;

  const emptyStatePanel = document.getElementById("resumeEmptyStatePanel");
  const tableWrapper = document.getElementById("resumeTableWrapper");

  if (pagedRecords.length === 0) {
    const isTotallyEmpty = (candidates || []).filter(c => !c.isDeleted).length === 0;
    const isClient = activeUser.role === "client";
    tbody.innerHTML = "";
    if (emptyStatePanel && resumeViewMode === "table") {
      emptyStatePanel.style.display = "flex";
      emptyStatePanel.innerHTML = `
        <div class="empty-state-icon" aria-hidden="true">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
        </div>
        <div class="empty-state-title">
          ${isTotallyEmpty ? t("emptyDatabaseTitle") : t("emptyTable")}
        </div>
        <div class="empty-state-desc">
          ${isTotallyEmpty ? t("emptyDatabaseDesc") : ""}
        </div>
        ${isTotallyEmpty && !isClient ? `
          <div class="empty-state-actions">
            <button type="button" class="btn-solid empty-state-btn" data-empty-action="add">${t("btnNewCandidate")}</button>
            <button type="button" class="btn-outlined empty-state-btn" data-empty-action="import">${t("btnImportCsv")}</button>
            <button type="button" class="btn-outlined empty-state-btn" data-empty-action="demo">${t("btnLoadDemo")}</button>
          </div>
        ` : (!isTotallyEmpty ? `
          <div class="empty-state-actions">
            <button type="button" class="btn-outlined empty-state-btn-sm" data-empty-action="reset">${t("btnSearchAll")}</button>
          </div>
        ` : "")}
      `;
      if (!emptyStatePanel.dataset.delegatedBound) {
        emptyStatePanel.dataset.delegatedBound = "1";
        emptyStatePanel.addEventListener("click", ev => {
          const actBtn = ev.target.closest("[data-empty-action]");
          if (!actBtn) return;
          const act = actBtn.getAttribute("data-empty-action");
          if (act === "add") openAddCandidateModal();
          else if (act === "import") document.getElementById("importCsvModal")?.showModal();
          else if (act === "demo") loadDemoCandidates();
          else if (act === "reset") document.getElementById("btnSearchAll")?.click();
        });
      }
      if (tableWrapper) tableWrapper.style.display = "none";
    } else {
      tbody.innerHTML = `<tr><td colspan="${activeCols.length}" style="padding: 40px 20px; text-align: center; color: var(--text-muted);">${t("emptyTable")}</td></tr>`;
    }
    updateBatchToolbarUI();
    syncTableResponsiveLabels();
    if (resumeViewMode === "kanban") {
      if (emptyStatePanel) emptyStatePanel.style.display = "none";
      renderKanbanBoard(filtered);
    }
    return;
  }

  if (emptyStatePanel) emptyStatePanel.style.display = "none";
  if (tableWrapper && resumeViewMode === "table") tableWrapper.style.display = "block";

  tbody.innerHTML = pagedRecords.map(c => buildCandidateRowHtml(c, activeCols)).join("");
  bindTableRowActions(tbody);
  const selectAllCb = document.getElementById("selectAllCandidatesCb");
  if (selectAllCb) {
    selectAllCb.checked = pagedRecords.length > 0 && pagedRecords.every(c => selectedCandidateIds.has(c.id));
    selectAllCb.addEventListener("change", () => {
      pagedRecords.forEach(c => {
        if (selectAllCb.checked) selectedCandidateIds.add(c.id);
        else selectedCandidateIds.delete(c.id);
      });
      renderResumeTable();
      updateBatchToolbarUI();
    });
  }
  updateBatchToolbarUI();
  syncTableResponsiveLabels();
  if (resumeViewMode === "kanban") {
    renderKanbanBoard(filtered);
  }
}

function getRawSortValue(candidate, colId) {
  if (colId === "status") return computeCandidateBadge(candidate);
  if (colId === "age") return calculateAge(candidate.birthDate) ?? -1;
  if (colId === "yearsOfService") return candidate.yearsOfService ?? -1;
  if (colId === "entryTime") return candidate.entryTime || "";
  return candidate[colId] || "";
}

function buildCandidateRowHtml(c, activeCols) {
  const badgeCode = computeCandidateBadge(c);
  const statusMeta = STATUS_CODES[badgeCode] || { isFailed: false };
  const calculatedAge = calculateAge(c.birthDate);
  const ageDisplay = calculatedAge === null ? "-" : calculatedAge;
  const badgeStyle = statusMeta.isFailed
    ? "background-color: var(--danger-dot); color: #ffffff;"
    : "background-color: var(--brand-primary); color: #161922; font-weight: 800;";

  const cells = activeCols.map(col => {
    switch (col.id) {
      case "candidate":
        return `
          <th scope="row" data-value="${escapeHtml(c.name)}">
            <div class="candidate-select-wrap">
              <input type="checkbox" class="candidate-row-check" value="${c.id}" ${selectedCandidateIds.has(c.id) ? "checked" : ""} aria-label="Select ${escapeHtml(c.name)}">
              <button type="button" class="candidate-link" data-action="profile" data-id="${c.id}">
                ${escapeHtml(c.name).replace(" ", '<span class="name-break"> </span>')}
                ${c.isUnviewed ? `<span style="display:inline-block; width:6px; height:6px; background-color:var(--danger-dot); border-radius:50%; margin-left:3px;" title="Unviewed"></span>` : ""}
                ${c.isDeleted ? `<span style="font-size:10px; color:var(--danger-dot); font-weight:700;"> [Archived]</span>` : ""}
              </button>
            </div>
          </th>
        `;
      case "nationality":
        return `<td>${escapeHtml(c.nationality || "")}</td>`;
      case "status":
        return `
          <td data-value="${badgeCode}">
            <span class="status-count-badge" style="${badgeStyle}" title="${getStatusName(badgeCode)}">${badgeCode}</span>
          </td>
        `;
      case "gender":
        return `<td>${escapeHtml(c.gender || "")}</td>`;
      case "age":
        return `<td data-value="${escapeHtml(ageDisplay)}">${escapeHtml(ageDisplay)}</td>`;
      case "education":
        return `<td class="cell-wrap">${escapeHtml(formatEducationLabel(c.education, c.educationStatus))}</td>`;
      case "language":
        return `<td class="cell-wrap">${escapeHtml(c.language || "")}</td>`;
      case "yearsOfService":
        return `<td data-value="${c.yearsOfService}">${c.yearsOfService}</td>`;
      case "recommendedPosition":
        return `<td class="cell-wrap">${escapeHtml(c.recommendedPosition || "")}</td>`;
      case "recommendedCompany":
        return `<td class="cell-wrap">${escapeHtml(c.recommendedCompany || "")}</td>`;
      case "entryTime":
        const parts = (c.entryTime || "").split(" ");
        return `<td data-value="${escapeHtml(c.entryTime)}">${parts[0] || ""}<br>${parts[1] || ""}</td>`;
      case "operation":
        if (activeUser.role === "client") {
          return `
            <td>
              <div class="op-btn-stack">
                <button type="button" class="op-btn" style="color: var(--success-color); font-weight: 600;" data-action="client-approve" data-id="${c.id}">Approve Interview</button>
                <button type="button" class="op-btn" style="color: var(--danger-dot);" data-action="client-reject" data-id="${c.id}">Reject CV</button>
                <button type="button" class="op-btn" data-action="download" data-id="${c.id}">${t("actDownloadResume")}</button>
              </div>
            </td>
          `;
        }
        return `
          <td>
            <div class="op-btn-stack">
              <button type="button" class="op-btn" data-action="download" data-id="${c.id}">${t("actDownloadResume")}</button>
              <button type="button" class="op-btn" data-action="repeat" data-id="${c.id}">${t("actRecRepeat")}</button>
              <button type="button" class="op-btn" data-action="list" data-id="${c.id}">${t("actRecList")}</button>
              <button type="button" class="op-btn" data-action="schedule" data-id="${c.id}" title="Schedule Interview">Interview</button>
              <button type="button" class="op-btn" data-action="offer" data-id="${c.id}" title="Generate Offer Letter">Offer</button>
              <button type="button" class="op-btn" data-action="outreach" data-id="${c.id}" title="WhatsApp / Email Outreach">Contact</button>
            </div>
          </td>
        `;
      default:
        return `<td></td>`;
    }
  });

  return `<tr data-candidate-id="${c.id}" class="${c.isDeleted ? 'archived-row' : ''}">${cells.join("")}</tr>`;
}

function handleColumnSort(colId, buttonEl) {
  const th = buttonEl.closest("th");
  const table = document.getElementById("resumeDataTable");
  const tbody = document.getElementById("resumeTableBody");
  const statusEl = document.getElementById("sortStatusRegion");
  if (!th || !table || !tbody) return;

  const nextDir = th.getAttribute("aria-sort") === "ascending" ? "descending" : "ascending";
  sortState = { columnId: colId, direction: nextDir };

  for (const header of table.tHead.rows[0].cells) {
    header.removeAttribute("aria-sort");
  }
  th.setAttribute("aria-sort", nextDir);

  renderResumeTable();

  if (statusEl) {
    statusEl.textContent = `Sorted by ${buttonEl.textContent.trim()}, ${nextDir}`;
  }
}

/**
 * 7. ROW OPERATIONS & FULL PROFILE MODAL (DK-01 s.d DK-06)
 */
function bindTableRowActions(container) {
  container.querySelectorAll("[data-action]").forEach(btn => {
    btn.addEventListener("click", () => {
      const action = btn.getAttribute("data-action");
      const id = btn.getAttribute("data-id");
      if (action === "profile") openCandidateProfileModal(id);
      if (action === "download") downloadCandidateResume(id);
      if (action === "repeat") openRecRepeatModal(id);
      if (action === "list") openRecListModal(id);
      if (action === "client-approve") clientApproveInterview(id);
      if (action === "client-reject") clientRejectResume(id);
      if (action === "schedule") openScheduleInterviewModal(id);
      if (action === "offer") openOfferLetterModal(id);
      if (action === "outreach") openOutreachModal(id);
    });
  });

  container.querySelectorAll(".candidate-row-check").forEach(cb => {
    cb.addEventListener("change", () => {
      if (cb.checked) selectedCandidateIds.add(cb.value);
      else selectedCandidateIds.delete(cb.value);
      updateBatchToolbarUI();
    });
  });
}

function openCandidateProfileModal(candidateId, activeTab = "overview", selectedCvIdx = 0) {
  const c = candidates.find(item => item.id === candidateId);
  if (!c) return;

  c.isUnviewed = false;
  if (!Array.isArray(c.cvVersions) || c.cvVersions.length === 0) {
    c.cvVersions = [{
      version: "v1 (Original)",
      uploadedAt: c.entryTime,
      uploadedBy: c.ownerName || "Rina Wijaya",
      content: null
    }];
  }
  saveCandidates(candidates);

  const dialog = document.getElementById("profileModal");
  const body = document.getElementById("profileModalBody");
  if (!dialog || !body) return;

  try {
    const savedFs = localStorage.getItem("profile_modal_fullscreen") === "true";
    dialog.classList.toggle("is-fullscreen", savedFs);
    updateProfileFullscreenBtnState(savedFs);
  } catch (e) {}

  const currentBadge = computeCandidateBadge(c);
  const calculatedAge = calculateAge(c.birthDate) ?? "-";
  const safeCvIdx = Math.min(Math.max(0, selectedCvIdx), c.cvVersions.length - 1);
  const activeCvObj = c.cvVersions[safeCvIdx];
  const cvPreviewContent = activeCvObj.content || generateResumeText(c);

  const isClientRole = activeUser.role === "client";
  const clientScopedRecs = isClientRole && activeUser.clientCompany
    ? (c.recommendations || []).filter(r => r.company.toLowerCase() === activeUser.clientCompany.toLowerCase())
    : (c.recommendations || []);
  const displayComp = isClientRole && activeUser.clientCompany ? activeUser.clientCompany : (c.recommendedCompany || "-");

  body.innerHTML = `
    <!-- Candidate Header -->
    <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; padding-bottom: 12px; border-bottom: 1px solid var(--border-base); margin-bottom: 14px;">
      <div>
        <h3 style="font-size: 18px; font-weight: 800; color: var(--text-primary);">
          ${escapeHtml(c.name)}
          ${c.isDeleted ? `<span style="font-size: 11px; color: var(--danger-dot); margin-left: 6px;">[ARCHIVED]</span>` : ""}
        </h3>
        <p style="color: var(--text-secondary); margin-top: 2px;">
          ${escapeHtml(c.recommendedPosition || "-")} — <strong>${escapeHtml(displayComp)}</strong>
        </p>
        <p style="font-size: 11.5px; color: var(--text-muted); margin-top: 3px;">
          ID: ${c.id} | ${escapeHtml(c.email || "-")} | ${escapeHtml(c.phone || "-")} | ${c.domicile || "Indonesia"}
        </p>
      </div>
      <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 4px;">
        <span class="status-count-badge" style="font-size: 13px; padding: 3px 9px;">
          ${currentBadge} - ${getStatusName(currentBadge)}
        </span>
        <div style="display: flex; gap: 6px; margin-top: 6px; flex-wrap: wrap;">
          ${isClientRole ? `
            <button type="button" class="btn-solid" id="btnProfileClientApprove" style="height: 28px; font-size: 11.5px; padding: 0 12px;">Approve Interview</button>
            <button type="button" class="btn-outlined" id="btnProfileClientReject" style="height: 28px; font-size: 11.5px; padding: 0 12px; color: var(--danger-dot); border-color: var(--danger-dot);">Reject CV</button>
          ` : `
            <button type="button" class="btn-outlined" id="btnProfileOutreach" style="height: 28px; font-size: 11.5px; padding: 0 10px;">${t("btnContactWaEmail")}</button>
            <button type="button" class="btn-outlined" id="btnProfileScheduleInt" style="height: 28px; font-size: 11.5px; padding: 0 10px;">${t("btnScheduleIntShort")}</button>
            <button type="button" class="btn-outlined" id="btnProfileGenOffer" style="height: 28px; font-size: 11.5px; padding: 0 10px;">${t("btnGenOfferShort")}</button>
            <button type="button" class="btn-outlined" id="btnToggleSoftDelete" style="height: 28px; font-size: 11.5px; padding: 0 10px; color: var(--warning-color);">
              ${c.isDeleted ? t("btnRestoreArchive") : t("btnArchiveSoft")}
            </button>
            ${activeUser.role === "superadmin" ? `
              <button type="button" class="btn-outlined" id="btnHardDeleteCandidate" style="height: 28px; font-size: 11.5px; padding: 0 10px; color: var(--danger-dot); border-color: var(--danger-dot);">
                ${t("btnDeletePermanent")}
              </button>
            ` : ""}
          `}
        </div>
      </div>
    </div>

    <!-- Sub-tabs navigation -->
    <div class="profile-subtabs">
      <button type="button" class="profile-tab-btn ${activeTab === 'overview' ? 'active' : ''}" data-ptab="overview">${t("tabOverview")}</button>
      <button type="button" class="profile-tab-btn ${activeTab === 'workEdu' ? 'active' : ''}" data-ptab="workEdu">${t("tabWorkEdu")}</button>
      <button type="button" class="profile-tab-btn ${activeTab === 'cvViewer' ? 'active' : ''}" data-ptab="cvViewer">${t("tabCvViewer")}</button>
      <button type="button" class="profile-tab-btn ${activeTab === 'timeline' ? 'active' : ''}" data-ptab="timeline">${t("tabTimeline")}</button>
    </div>

    <!-- PANE 1: Overview & Contacts (DK-01) -->
    <div id="pane-overview" class="profile-tab-pane ${activeTab === 'overview' ? 'active' : ''}">
      <div class="form-grid" style="margin-bottom: 14px;">
        <div class="form-field">
          <label>${t("fldNationality")}</label>
          <div>${escapeHtml(c.nationality || "-")}</div>
        </div>
        <div class="form-field">
          <label>${t("fldGender")} / ${t("fldAge")}</label>
          <div>${escapeHtml(c.gender)} (${calculatedAge} Years, b. ${c.birthDate || "-"})</div>
        </div>
        <div class="form-field">
          <label>${t("fldEducation")}</label>
          <div>${escapeHtml(formatEducationLabel(c.education, c.educationStatus))}</div>
        </div>
        <div class="form-field">
          <label>${t("fldYearsService")}</label>
          <div>${c.yearsOfService} Years</div>
        </div>
        <div class="form-field">
          <label>${t("fldSalaryExpectation")}</label>
          <div style="font-weight: 600; color: var(--success-color);">${escapeHtml(c.salaryExpectation || "Negotiable")}</div>
        </div>
        <div class="form-field">
          <label>${t("fldCurrentSalary")}</label>
          <div>${escapeHtml(c.currentSalary || "-")}</div>
        </div>
        <div class="form-field">
          <label>${t("fldAvailability")}</label>
          <div>${escapeHtml(c.availability || "Immediate")}</div>
        </div>
        <div class="form-field">
          <label>${t("fldWhatsApp")}</label>
          <div>${escapeHtml(c.whatsapp || c.phone || "-")}</div>
        </div>
        <div class="form-field full">
          <label>${t("colLanguage")}</label>
          <div>${escapeHtml(c.language || "-")}</div>
        </div>
        <div class="form-field full">
          <label>${t("fldSummary")}</label>
          <p style="color: var(--text-secondary); line-height: 1.55;">${escapeHtml(c.summary || "-")}</p>
        </div>
        <div class="form-field full">
          <label>${t("fldTags")} (DK-06)</label>
          <div id="candidateTagsContainer" style="display: flex; flex-wrap: wrap; gap: 5px; margin-top: 3px; margin-bottom: 6px;">
            ${(c.tags || ["Siap Relokasi", "Verified"]).map((tg, idx) => `
              <span class="col-tag">
                ${escapeHtml(tg)}
                ${!isClientRole ? `<button type="button" class="tag-remove-btn" data-tag-idx="${idx}" style="border:none; background:transparent; cursor:pointer; font-size:11px; padding:0 2px; min-block-size:18px; min-inline-size:18px;" aria-label="Remove tag">×</button>` : ""}
              </span>
            `).join("")}
          </div>
          ${!isClientRole ? `
            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
              <input type="text" id="newCandidateTagInput" class="ctrl-input" placeholder="${escapeHtml(t("phAddSkillTag"))}" style="height: 30px; font-size: 12px; flex: 1;">
              <button type="button" id="btnAddCandidateTag" class="btn-outlined" style="height: 30px; font-size: 11.5px; padding: 0 12px;">${t("btnAddTagShort")}</button>
            </div>
          ` : ""}
        </div>

        ${!isClientRole ? `
          <div class="form-field full">
            <label>${t("lblInternalNotes")}</label>
            <div style="display: flex; flex-direction: column; gap: 6px; margin-bottom: 8px;">
              ${(c.internalNotes || []).length === 0 ? `<small style="color: var(--text-muted);">${t("msgNoInternalNotes")}</small>` : (c.internalNotes || []).map(note => `
                <div style="padding: 6px 10px; background: var(--bg-subtle); border-left: 2px solid var(--brand-primary); font-size: 12px; border-radius: var(--radius-sm);">
                  <div>${escapeHtml(note.text)}</div>
                  <small style="color: var(--text-muted);">${escapeHtml(note.author)} • ${escapeHtml(note.timestamp)}</small>
                </div>
              `).join("")}
            </div>
            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
              <input type="text" id="newInternalNoteInput" class="ctrl-input" placeholder="${escapeHtml(t("phAddInternalNote"))}" style="height: 30px; font-size: 12px; flex: 1;">
              <button type="button" id="btnAddInternalNote" class="btn-outlined" style="height: 30px; font-size: 11.5px; padding: 0 12px;">${t("btnAddNoteShort")}</button>
            </div>
          </div>
        ` : ""}
      </div>

      <!-- Recommendation Management with Valid Transitions (DK-04) -->
      <div style="margin-top: 14px;">
        <label style="font-weight: 600; font-size: 12px; margin-bottom: 6px; display: block;">${t("lblManageRecs")}</label>
        <div style="display: flex; flex-direction: column; gap: 8px;">
          ${clientScopedRecs.map(r => `
            <div style="padding: 10px 12px; border: 1px solid var(--border-base); border-radius: var(--radius-md); background-color: var(--bg-subtle); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
              <div>
                <strong>${escapeHtml(r.company)}</strong> — ${escapeHtml(r.position)}<br>
                <small style="color: var(--text-muted);">${r.timestamp} • Consultant: ${escapeHtml(r.consultantName || "Rina")}</small>
              </div>
              <div style="display: flex; align-items: center; gap: 8px;">
                ${isClientRole ? `
                  <span class="status-count-badge">${r.statusCode} - ${getStatusName(r.statusCode)}</span>
                ` : `
                  <select class="ctrl-select rec-stage-changer" data-candidate-id="${c.id}" data-rec-id="${r.id}" style="height: 30px; font-size: 12px;">
                    ${Object.values(STATUS_CODES).map(st => `
                      <option value="${st.code}" ${r.statusCode === st.code ? "selected" : ""}>
                        ${st.code} - ${getStatusName(st.code)}
                      </option>
                    `).join("")}
                  </select>
                `}
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    </div>

    <!-- PANE 2: Experience & Education (DK-02) -->
    <div id="pane-workEdu" class="profile-tab-pane ${activeTab === 'workEdu' ? 'active' : ''}">
      <h4 style="font-size: 13px; font-weight: 600; margin-bottom: 8px;">Employment History</h4>
      <div class="table-wrapper" style="margin-bottom: 10px;">
        <table class="data-table data-table--compact">
          <thead>
            <tr>
              <th>Role</th>
              <th>Company</th>
              <th>Period</th>
              <th>Responsibilities</th>
            </tr>
          </thead>
          <tbody>
            ${(c.workHistory || [
              { role: c.recommendedPosition || "Professional", company: "Previous Tech Firm", period: "2020 - 2026", desc: "Handled key project deliverables." }
            ]).map(w => `
              <tr>
                <th scope="row"><strong>${escapeHtml(w.role)}</strong></th>
                <td>${escapeHtml(w.company)}</td>
                <td>${escapeHtml(w.period)}</td>
                <td style="text-align: left; font-size: 11.5px;">${escapeHtml(w.desc)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
      ${!isClientRole ? `
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap: 6px; margin-bottom: 18px; padding: 10px; background: var(--bg-subtle); border: 1px solid var(--border-base); border-radius: var(--radius-sm);">
        <input type="text" id="workRoleInput" class="ctrl-input" placeholder="Role / Job Title" style="height: 28px; font-size: 12px;">
        <input type="text" id="workCompanyInput" class="ctrl-input" placeholder="Company Name" style="height: 28px; font-size: 12px;">
        <input type="text" id="workPeriodInput" class="ctrl-input" placeholder="Period (e.g. 2021 - 2025)" style="height: 28px; font-size: 12px;">
        <input type="text" id="workDescInput" class="ctrl-input" placeholder="Key Responsibilities" style="height: 28px; font-size: 12px;">
        <button type="button" id="btnAddWorkHistory" class="btn-outlined" style="height: 28px; font-size: 12px;">+ Add Work</button>
      </div>
      ` : ""}

      <h4 style="font-size: 13px; font-weight: 600; margin-bottom: 8px;">Education & Degrees</h4>
      <div class="table-wrapper" style="margin-bottom: 10px;">
        <table class="data-table data-table--compact">
          <thead>
            <tr>
              <th>Degree / Level</th>
              <th>Institution</th>
              <th>Graduation Year</th>
            </tr>
          </thead>
          <tbody>
            ${(c.educationHistory || [
              { degree: c.education || "Bachelor", institution: "Reputable University", year: "2019" }
            ]).map(e => `
              <tr>
                <th scope="row"><strong>${escapeHtml(e.degree)}</strong></th>
                <td>${escapeHtml(e.institution)}</td>
                <td>${escapeHtml(e.year)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
      ${!isClientRole ? `
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 6px; padding: 10px; background: var(--bg-subtle); border: 1px solid var(--border-base); border-radius: var(--radius-sm);">
        <input type="text" id="eduDegreeInput" class="ctrl-input" placeholder="Degree (e.g. Bachelor S1)" style="height: 28px; font-size: 12px;">
        <input type="text" id="eduInstInput" class="ctrl-input" placeholder="University / Institution" style="height: 28px; font-size: 12px;">
        <input type="number" id="eduYearInput" class="ctrl-input" min="1960" max="2035" step="1" placeholder="Graduation Year (e.g. 2020)" style="height: 28px; font-size: 12px;">
        <button type="button" id="btnAddEduHistory" class="btn-outlined" style="height: 28px; font-size: 12px;">+ Add Education</button>
      </div>
      ` : ""}
    </div>

    <!-- PANE 3: Multi-Version CV Document Viewer (DK-03) -->
    <div id="pane-cvViewer" class="profile-tab-pane ${activeTab === 'cvViewer' ? 'active' : ''}">
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px;">
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <label for="cvVersionSelect" style="font-size: 12px; font-weight: 600;">${t("lblCvVersion") || "Versi CV"}:</label>
          <select id="cvVersionSelect" class="ctrl-select" style="height: 30px; font-size: 12px; min-width: 180px;">
            ${c.cvVersions.map((ver, idx) => `
              <option value="${idx}" ${idx === safeCvIdx ? "selected" : ""}>${escapeHtml(ver.version)} — ${escapeHtml(ver.uploadedAt)}</option>
            `).join("")}
          </select>
        </div>
        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
          ${!isClientRole ? `
          <button type="button" id="btnAddCvVersion" class="btn-outlined" style="height: 30px; padding: 0 12px; font-size: 12px; display: inline-flex; align-items: center; gap: 5px;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            ${t("btnUploadNewCvVersion") || "+ Unggah Versi Baru"}
          </button>
          <input type="file" id="cvVersionFileInput" accept=".pdf,.doc,.docx,.txt,.rtf" style="display: none;">
          ` : ""}
          <button type="button" class="btn-solid" data-cv-action="download" data-cid="${escapeHtml(c.id)}" data-cv-idx="${safeCvIdx}" style="height: 30px; padding: 0 12px; font-size: 12px; display: inline-flex; align-items: center; gap: 5px;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            ${activeCvObj.fileName ? `Unduh ${escapeHtml(activeCvObj.fileName)}` : (t("btnDownloadThisVersion") || "Unduh Versi Ini")}
          </button>
        </div>
      </div>

      ${activeCvObj.fileName ? `
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 14px; background: var(--bg-hover, rgba(0,0,0,0.03)); border: 1px solid var(--border-base); border-radius: var(--radius-md, 8px); margin-bottom: 12px; flex-wrap: wrap;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-size: 24px;">${getCvFileIcon(activeCvObj.fileName)}</span>
            <div>
              <div style="font-weight: 700; color: var(--text-primary); font-size: 13px;">${escapeHtml(activeCvObj.fileName)}</div>
              <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">
                ${activeCvObj.fileSize ? (activeCvObj.fileSize / 1024).toFixed(1) + ' KB • ' : ''}Diunggah oleh <strong>${escapeHtml(activeCvObj.uploadedBy || 'User')}</strong> (${escapeHtml(activeCvObj.uploadedAt)})
              </div>
            </div>
          </div>
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
            ${(activeCvObj.fileType === 'application/pdf' || activeCvObj.fileName.toLowerCase().endsWith('.pdf')) ? `
              <button type="button" class="btn-outlined" data-cv-action="preview" data-cid="${escapeHtml(c.id)}" data-cv-idx="${safeCvIdx}" style="height: 28px; padding: 0 10px; font-size: 11.5px; display: inline-flex; align-items: center; gap: 5px;">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                ${t("btnPreviewCvFile") || "Pratinjau File"}
              </button>
            ` : ''}
            <button type="button" class="btn-solid" data-cv-action="download" data-cid="${escapeHtml(c.id)}" data-cv-idx="${safeCvIdx}" style="height: 28px; padding: 0 12px; font-size: 11.5px; display: inline-flex; align-items: center; gap: 5px;">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              ${t("btnDownloadOriginalFile") || "Unduh File Asli"}
            </button>
          </div>
        </div>

        ${(activeCvObj.fileType === 'application/pdf' || activeCvObj.fileName.toLowerCase().endsWith('.pdf')) ? `
          <div class="cv-pdf-frame-card">
            <iframe id="cvPdfViewerFrame" ${isSafePdfDataUrl(activeCvObj.fileDataUrl) ? `src="${escapeHtml(activeCvObj.fileDataUrl)}"` : ""} referrerpolicy="no-referrer" style="width: 100%; height: 100%; border: none;" title="${escapeHtml(activeCvObj.fileName)}"></iframe>
          </div>
        ` : `
          <div class="cv-nonpdf-card">
            <div style="margin-bottom: 8px; display: flex; justify-content: center;">${getCvFileIcon(activeCvObj.fileName, 34)}</div>
            <div style="font-size: 14px; font-weight: 700; color: var(--text-primary);">${escapeHtml(activeCvObj.fileName)}</div>
            <p style="font-size: 12px; color: var(--text-secondary); margin-top: 4px; max-width: 480px; margin-left: auto; margin-right: auto;">
              Dokumen asli tersimpan dengan format asli (${escapeHtml(activeCvObj.fileName.split('.').pop().toUpperCase())}). Anda dapat mengunduh dan membukanya langsung di aplikasi dokumen.
            </p>
            <div style="margin-top: 14px;">
              <button type="button" class="btn-solid" data-cv-action="download" data-cid="${escapeHtml(c.id)}" data-cv-idx="${safeCvIdx}" style="height: 32px; padding: 0 16px; font-size: 12px; display: inline-flex; align-items: center; gap: 6px;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                Unduh ${escapeHtml(activeCvObj.fileName)}
              </button>
            </div>
          </div>
        `}
      ` : `
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 14px; background: var(--bg-hover, rgba(0,0,0,0.02)); border: 1px dashed var(--border-base); border-radius: var(--radius-md, 8px); margin-bottom: 12px; flex-wrap: wrap;">
          <div style="font-size: 12px; color: var(--text-secondary); display: inline-flex; align-items: center; gap: 6px;">
            ${getCvFileIcon("resume.txt", 15)}
            <span>${t("lblNoOriginalFile") || "Versi ini menggunakan format resume teks. Klik '+ Unggah Versi Baru' jika ingin melampirkan file CV asli (PDF / Word)."}</span>
          </div>
          <button type="button" class="btn-outlined btn-trigger-cv-upload" style="height: 28px; padding: 0 10px; font-size: 11.5px; display: inline-flex; align-items: center; gap: 5px;">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            Unggah File Asli
          </button>
        </div>
        <div class="cv-preview-paper">${escapeHtml(cvPreviewContent)}</div>
      `}
    </div>

    <!-- PANE 4: Activity Timeline (DK-05) -->
    <div id="pane-timeline" class="profile-tab-pane ${activeTab === 'timeline' ? 'active' : ''}">
      <div class="timeline-track">
        <div class="timeline-item">
          <div class="timeline-time">${c.entryTime}</div>
          <div class="timeline-title">Candidate Profile Created</div>
          <div class="timeline-desc">Initial registration into NextKerja Resume Lib by ${escapeHtml(c.ownerName || "Rina Wijaya")}.</div>
        </div>
        ${(c.recommendations || []).map(r => `
          <div class="timeline-item">
            <div class="timeline-time">${r.timestamp}</div>
            <div class="timeline-title">Recommended to ${escapeHtml(r.company)} (${escapeHtml(r.position)})</div>
            <div class="timeline-desc">Status: Code ${r.statusCode} (${getStatusName(r.statusCode)}) • PIC: ${escapeHtml(r.consultantName || "Rina Wijaya")}. ${r.reason ? `[Reason: ${escapeHtml(r.reason)}]` : ""} Note: ${escapeHtml(r.notes || "-")}</div>
          </div>
        `).join("")}
      </div>
    </div>
  `;

  // Bind sub-tabs inside profile modal
  body.querySelectorAll(".profile-tab-btn").forEach(tBtn => {
    tBtn.addEventListener("click", () => {
      body.querySelectorAll(".profile-tab-btn").forEach(b => b.classList.remove("active"));
      body.querySelectorAll(".profile-tab-pane").forEach(p => p.classList.remove("active"));

      tBtn.classList.add("active");
      const targetPane = body.querySelector(`#pane-${tBtn.getAttribute("data-ptab")}`);
      if (targetPane) targetPane.classList.add("active");
      scrollTabIntoView(tBtn);
    });
  });

  // Bind DK-06 Tags & Internal Notes
  body.querySelector("#btnAddCandidateTag")?.addEventListener("click", () => {
    const tagVal = body.querySelector("#newCandidateTagInput")?.value.trim();
    if (!tagVal) return;
    if (!Array.isArray(c.tags)) c.tags = ["Siap Relokasi", "Verified"];
    if (!c.tags.includes(tagVal)) c.tags.push(tagVal);
    saveCandidates(candidates);
    addAuditLog("ADD_TAG", `Candidate ${c.name}`, `Added tag "${tagVal}"`);
    openCandidateProfileModal(c.id, "overview");
  });

  body.querySelectorAll(".tag-remove-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.getAttribute("data-tag-idx"), 10);
      if (!Array.isArray(c.tags)) c.tags = ["Siap Relokasi", "Verified"];
      const removed = c.tags.splice(idx, 1)[0];
      saveCandidates(candidates);
      addAuditLog("REMOVE_TAG", `Candidate ${c.name}`, `Removed tag "${removed}"`);
      openCandidateProfileModal(c.id, "overview");
    });
  });

  body.querySelector("#btnAddInternalNote")?.addEventListener("click", () => {
    const noteText = body.querySelector("#newInternalNoteInput")?.value.trim();
    if (!noteText) return;
    if (!Array.isArray(c.internalNotes)) c.internalNotes = [];
    c.internalNotes.unshift({
      id: `NOTE-${Date.now()}`,
      text: noteText,
      author: activeUser.name,
      timestamp: formatTimestamp(new Date())
    });
    saveCandidates(candidates);
    addAuditLog("INTERNAL_NOTE", `Candidate ${c.name}`, `Added internal note`);
    openCandidateProfileModal(c.id, "overview");
  });

  // Bind DK-03 Multi-Version CV switcher & uploader
  body.querySelector("#cvVersionSelect")?.addEventListener("change", e => {
    const idx = parseInt(e.target.value, 10) || 0;
    openCandidateProfileModal(c.id, "cvViewer", idx);
  });

  // If active version has PDF but fileDataUrl is missing from memory, load from IndexedDB
  const pdfFrame = body.querySelector("#cvPdfViewerFrame");
  if (pdfFrame && !pdfFrame.getAttribute("src") && activeCvObj?.fileKey && typeof CvFileDB !== "undefined") {
    CvFileDB.getFile(activeCvObj.fileKey).then(url => {
      if (url && isSafePdfDataUrl(url)) {
        activeCvObj.fileDataUrl = url;
        pdfFrame.src = url;
      }
    });
  }

  if (body.dataset.cvActionBound !== "1") {
    body.dataset.cvActionBound = "1";
    body.addEventListener("click", ev => {
      const btn = ev.target.closest("[data-cv-action]");
      if (!btn) return;
      const action = btn.getAttribute("data-cv-action");
      const cid = btn.getAttribute("data-cid");
      const idx = parseInt(btn.getAttribute("data-cv-idx"), 10) || 0;
      if (!cid) return;
      if (action === "preview") previewCandidateCvFile(cid, idx);
      else if (action === "download") downloadCandidateResume(cid, idx);
    });
  }

  body.querySelector("#btnAddCvVersion")?.addEventListener("click", () => {
    body.querySelector("#cvVersionFileInput")?.click();
  });
  body.querySelectorAll(".btn-trigger-cv-upload").forEach(btn => {
    btn.addEventListener("click", () => {
      body.querySelector("#cvVersionFileInput")?.click();
    });
  });

  body.querySelector("#cvVersionFileInput")?.addEventListener("change", async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isSupportedCvFile(file.name)) {
      e.target.value = "";
      await showAlertDialog({
        title: t("alertUnsupportedCvTitle"),
        message: t("alertUnsupportedCvMsg").replace("{filename}", file.name),
        type: "warning"
      });
      return;
    }
    const verLabel = `v${c.cvVersions.length + 1} (${file.name})`;

    let fileDataUrl = null;
    try {
      fileDataUrl = await readFileAsDataUrl(file);
    } catch (readErr) {
      console.warn("Could not read file as Data URL:", readErr);
    }

    const fileKey = `cv_${c.id}_v${c.cvVersions.length + 1}_${Date.now()}`;
    if (fileDataUrl && typeof CvFileDB !== "undefined") {
      await CvFileDB.saveFile(fileKey, fileDataUrl);
    }

    const addVer = (contentText) => {
      c.cvVersions.unshift({
        version: verLabel,
        fileName: file.name,
        fileType: file.type || "application/octet-stream",
        fileSize: file.size,
        fileKey: fileKey,
        fileDataUrl: fileDataUrl,
        uploadedAt: formatTimestamp(new Date()),
        uploadedBy: activeUser.name,
        content: contentText
      });
      saveCandidates(candidates);
      addAuditLog("UPLOAD_CV_VERSION", `Candidate ${c.name}`, `Uploaded CV version ${verLabel} (${file.name})`);
      showToast(t("msgCvVersionAdded").replace("{version}", verLabel));
      openCandidateProfileModal(c.id, "cvViewer", 0);
    };

    try {
      const extractedText = await extractTextFromCvFile(file);
      if (extractedText && extractedText.trim().length > 10) {
        addVer(extractedText.trim());
      } else {
        addVer(generateResumeText(c));
      }
    } catch (err) {
      addVer(generateResumeText(c));
    }
  });

  // Bind status transitions (DK-04) via shared helper
  body.querySelectorAll(".rec-stage-changer").forEach(sel => {
    sel.addEventListener("change", async e => {
      const recId = sel.getAttribute("data-rec-id");
      const newCode = parseInt(e.target.value, 10);
      const ok = await transitionCandidateStage(c.id, newCode, recId);
      if (!ok) {
        sel.value = String(c.recommendations?.find(r => r.id === recId)?.statusCode || 10);
      } else {
        openCandidateProfileModal(c.id, "overview");
      }
    });
  });

  body.querySelector("#btnProfileClientApprove")?.addEventListener("click", () => {
    clientApproveInterview(c.id);
    openCandidateProfileModal(c.id, activeTab, safeCvIdx);
  });
  body.querySelector("#btnProfileClientReject")?.addEventListener("click", async () => {
    dialog.close();
    await clientRejectResume(c.id);
  });

  body.querySelector("#btnProfileOutreach")?.addEventListener("click", () => {
    dialog.close();
    openOutreachModal(c.id);
  });

  body.querySelector("#btnAddWorkHistory")?.addEventListener("click", () => {
    const role = body.querySelector("#workRoleInput")?.value.trim();
    const company = body.querySelector("#workCompanyInput")?.value.trim();
    const period = body.querySelector("#workPeriodInput")?.value.trim() || "2023 - Present";
    const desc = body.querySelector("#workDescInput")?.value.trim() || "-";
    if (!role || !company) {
      showToast("Please fill Role and Company name.", "error");
      return;
    }
    if (!Array.isArray(c.workHistory)) {
      c.workHistory = [{ role: c.recommendedPosition || "Professional", company: "Previous Tech Firm", period: "2020 - 2026", desc: "Handled key project deliverables." }];
    }
    c.workHistory.unshift({ role, company, period, desc });
    saveCandidates(candidates);
    addAuditLog("ADD_WORK_HISTORY", `Candidate ${c.name}`, `Added employment ${role} at ${company}`);
    showToast(`Added employment history: ${role}`);
    openCandidateProfileModal(c.id, "workEdu");
  });

  body.querySelector("#btnAddEduHistory")?.addEventListener("click", () => {
    const degree = body.querySelector("#eduDegreeInput")?.value.trim();
    const institution = body.querySelector("#eduInstInput")?.value.trim();
    const rawYear = body.querySelector("#eduYearInput")?.value.trim();
    const yearNum = rawYear ? parseInt(rawYear, 10) : 2022;
    if (!degree || !institution) {
      showToast(t("msgFillDegreeAndInstitution"));
      return;
    }
    if (rawYear && (isNaN(yearNum) || yearNum < 1960 || yearNum > 2035)) {
      showAlertDialog({
        title: t("alertNotification"),
        message: t("alertInvalidGradYear"),
        type: "warning"
      });
      return;
    }
    const year = String(yearNum);
    if (!Array.isArray(c.educationHistory)) {
      c.educationHistory = [{ degree: c.education || "Bachelor", institution: "Reputable University", year: "2019" }];
    }
    c.educationHistory.unshift({ degree, institution, year });
    saveCandidates(candidates);
    addAuditLog("ADD_EDU_HISTORY", `Candidate ${c.name}`, `Added education ${degree} at ${institution}`);
    showToast(`Added education record: ${degree}`);
    openCandidateProfileModal(c.id, "workEdu");
  });

  body.querySelector("#btnProfileScheduleInt")?.addEventListener("click", () => {
    dialog.close();
    openScheduleInterviewModal(c.id);
  });

  body.querySelector("#btnProfileGenOffer")?.addEventListener("click", () => {
    dialog.close();
    openOfferLetterModal(c.id);
  });

  body.querySelector("#btnToggleSoftDelete")?.addEventListener("click", () => {
    toggleSoftDeleteCandidate(c.id);
    dialog.close();
  });

  body.querySelector("#btnHardDeleteCandidate")?.addEventListener("click", async () => {
    if (await hardDeleteCandidate(c.id)) {
      dialog.close();
    }
  });

  syncTableResponsiveLabels();
  if (!dialog.open) {
    dialog.showModal();
  }
}

function generateResumeText(c) {
  const currentBadge = computeCandidateBadge(c);
  return [
    "======================================================================",
    `                    CURRICULUM VITAE / RESUME                         `,
    "======================================================================",
    `Candidate ID         : ${c.id}`,
    `Full Name            : ${c.name}`,
    `Nationality          : ${c.nationality || "-"}`,
    `Gender / Age         : ${c.gender} / ${calculateAge(c.birthDate) ?? "-"} (b. ${c.birthDate || "-"})`,
    `Domicile             : ${c.domicile || "Indonesia"}`,
    `Education            : ${c.education || "-"}`,
    `Languages            : ${c.language || "-"}`,
    `Years of Service     : ${c.yearsOfService} Years`,
    `Expected Salary      : ${c.salaryExpectation || "Negotiable"} (Current: ${c.currentSalary || "-"})`,
    `Availability         : ${c.availability || "Immediate"}`,
    `Email / WhatsApp     : ${c.email || "-"} / ${c.whatsapp || c.phone || "-"}`,
    "----------------------------------------------------------------------",
    `LATEST STATUS & RECOMMENDATION`,
    `Current Status Badge : ${currentBadge} (${getStatusName(currentBadge)})`,
    `Position             : ${c.recommendedPosition || "-"}`,
    `Target Company       : ${c.recommendedCompany || "-"}`,
    `Entry Timestamp      : ${c.entryTime}`,
    "----------------------------------------------------------------------",
    `PROFESSIONAL SUMMARY`,
    `${c.summary || "-"}`,
    "----------------------------------------------------------------------",
    `EMPLOYMENT HISTORY`,
    ...(c.workHistory || []).map((w, i) => `${i+1}. ${w.role} @ ${w.company} (${w.period})\n   ${w.desc}`),
    "----------------------------------------------------------------------",
    `RECOMMENDATION HISTORY (${(c.recommendations || []).length} records)`,
    ...(c.recommendations || []).map(
      (r, idx) => `${idx + 1}. [${r.timestamp}] ${r.position} @ ${r.company} (Status: ${r.statusCode} - ${getStatusName(r.statusCode)})\n   Consultant: ${r.consultantName || "Rina"} | Note: ${r.notes || "-"} ${r.reason ? `| Reason: ${r.reason}` : ""}`
    ),
    "======================================================================"
  ].join("\n");
}


/**
 * Get inline SVG icon based on CV file extension (zero emoji policy)
 */
function getCvFileIcon(fileName, size = 20) {
  const lower = String(fileName || "").toLowerCase();
  const color = lower.endsWith(".pdf")
    ? "var(--danger-dot)"
    : ((lower.endsWith(".docx") || lower.endsWith(".doc")) ? "var(--text-primary)" : "var(--text-secondary)");
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`;
}

/**
 * Open original CV file in a new browser tab for live preview
 */
async function previewCandidateCvFile(candidateId, cvVersionIdx = 0) {
  const c = candidates.find(item => item.id === candidateId);
  if (!c) return;

  const verObj = Array.isArray(c.cvVersions) && c.cvVersions[cvVersionIdx] ? c.cvVersions[cvVersionIdx] : null;
  let dataUrl = verObj ? verObj.fileDataUrl : null;
  if (!dataUrl && verObj && verObj.fileKey) {
    try {
      dataUrl = await CvFileDB.getFile(verObj.fileKey);
      if (dataUrl) verObj.fileDataUrl = dataUrl;
    } catch (e) {}
  }

  if (dataUrl && isSafeCvDataUrl(dataUrl)) {
    try {
      const blob = dataUrlToBlob(dataUrl);
      if (blob) {
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank", "noopener,noreferrer");
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        return;
      }
    } catch (e) {}
    window.open(dataUrl, "_blank", "noopener,noreferrer");
  } else if (dataUrl) {
    showToast("Blocked unsupported or unsafe CV preview format.", "warning");
  } else {
    showToast(t("lblNoOriginalFile") || "No original binary file attached to this version.");
  }
}

/**
 * Download Candidate Resume:
 * If an original uploaded file exists (.pdf, .docx, .doc, .txt), downloads the exact same original file!
 * Otherwise gracefully falls back to structured text resume.
 */
async function downloadCandidateResume(candidateId, cvVersionIdx = 0) {
  const c = candidates.find(item => item.id === candidateId);
  if (!c) return;

  const verObj = Array.isArray(c.cvVersions) && c.cvVersions[cvVersionIdx] ? c.cvVersions[cvVersionIdx] : null;

  // Retrieve dataUrl: check in-memory first, then IndexedDB
  let dataUrl = verObj ? verObj.fileDataUrl : null;
  if (!dataUrl && verObj && verObj.fileKey) {
    try {
      dataUrl = await CvFileDB.getFile(verObj.fileKey);
      if (dataUrl) {
        verObj.fileDataUrl = dataUrl;
      }
    } catch (e) {}
  }

  // If original binary file is available, download exact original file!
  if (dataUrl && verObj && verObj.fileName) {
    try {
      const blob = dataUrlToBlob(dataUrl);
      if (blob) {
        triggerBlobDownload(blob, verObj.fileName);
        addAuditLog("DOWNLOAD_RESUME", `Candidate ${c.name}`, `Downloaded original CV file: ${verObj.fileName}`);
        showToast(`${t("msgResumeDownloaded") || "Downloaded CV"}: ${verObj.fileName}`);
        return;
      }
    } catch (err) {
      console.warn("Blob download failed, fallback to direct dataUrl:", err);
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = verObj.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      addAuditLog("DOWNLOAD_RESUME", `Candidate ${c.name}`, `Downloaded original CV file: ${verObj.fileName}`);
      showToast(`${t("msgResumeDownloaded") || "Downloaded CV"}: ${verObj.fileName}`);
      return;
    }
  }

  // Fallback to structured text resume if no original binary file was uploaded
  const resumeContent = verObj && verObj.content ? verObj.content : generateResumeText(c);
  const blob = new Blob([resumeContent], { type: "text/plain;charset=utf-8" });
  triggerBlobDownload(blob, `Resume_${c.name.replace(/\s+/g, "_")}_${c.id}${verObj ? "_v" + (cvVersionIdx + 1) : ""}.txt`);

  addAuditLog("DOWNLOAD_RESUME", `Candidate ${c.name}`, `Downloaded CV file (${verObj ? verObj.version : "latest"})`);
  showToast(`${t("msgResumeDownloaded")} ${c.name}`);
}

/**
 * 8. RECOMMENDED REPEAT (6 Rules)
 */

function openRecListModal(candidateId) {
  const c = candidates.find(item => item.id === candidateId);
  if (!c) return;

  const dialog = document.getElementById("recListModal");
  const body = document.getElementById("recListModalBody");
  if (!dialog || !body) return;

  const recs = c.recommendations || [];
  const badgeCode = computeCandidateBadge(c);

  body.innerHTML = `
    <div style="margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
      <div>
        <strong style="font-size: 14px; color: var(--text-primary); font-weight: 800;">${escapeHtml(c.name)}</strong>
        <span style="margin-left: 8px; color: var(--text-muted); font-size: 12px;">(Status: ${badgeCode} - ${getStatusName(badgeCode)})</span>
      </div>
      <button type="button" class="btn-solid" id="btnQuickRepeatFromList" style="height: 28px; padding: 0 12px; font-size: 12px;">
        + ${t("actRecRepeat")}
      </button>
    </div>
    <div class="table-wrapper" style="max-height: 360px;">
      <table class="data-table">
        <thead>
          <tr>
            <th>${t("colRecPosition")}</th>
            <th>${t("colRecCompany")}</th>
            <th>${t("fldStage")}</th>
            <th>${t("fldConsultant")}</th>
            <th>${t("fldDate")}</th>
            <th>${t("fldReason")} / ${t("fldNotes")}</th>
          </tr>
        </thead>
        <tbody>
          ${recs.map(r => `
            <tr>
              <th scope="row"><strong>${escapeHtml(r.position)}</strong></th>
              <td>${escapeHtml(r.company)}</td>
              <td>
                <span class="status-count-badge" style="${STATUS_CODES[r.statusCode]?.isFailed ? 'background-color: var(--danger-dot); color: #ffffff;' : 'background-color: var(--brand-primary); color: #161922; font-weight: 800;'}">
                  ${r.statusCode}
                </span>
                <small style="display:block; font-size: 10.5px; color: var(--text-muted);">${getStatusName(r.statusCode)}</small>
              </td>
              <td>${escapeHtml(r.consultantName || "Rina")}</td>
              <td>${escapeHtml(r.timestamp)}</td>
              <td style="text-align: left; max-width: 220px;">
                ${r.reason ? `<strong style="color: var(--danger-dot);">[Reason: ${escapeHtml(r.reason)}]</strong><br>` : ""}
                ${escapeHtml(r.notes || "-")}
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;

  body.querySelector("#btnQuickRepeatFromList")?.addEventListener("click", () => {
    dialog.close();
    openRecRepeatModal(c.id);
  });

  syncTableResponsiveLabels();
  dialog.showModal();
}

/**
 * 9. ADD CANDIDATE WITH DUPLICATE CHECK (RL-20, RL-21)
 */
async function handleAddCandidateSubmit(e) {
  e.preventDefault();
  const name = document.getElementById("addName")?.value.trim();
  const nationality = document.getElementById("addNationality")?.value.trim() || "Indonesia";
  const gender = document.getElementById("addGender")?.value || "Male";
  const birthDate = document.getElementById("addBirthDate")?.value || "";
  const education = document.getElementById("addEducation")?.value || "undergraduate";
  const educationStatus = document.getElementById("addEducationStatus")?.value || "graduated";
  const language = document.getElementById("addLanguage")?.value.trim() || "Indonesian, English";
  const yearsRaw = document.getElementById("addYears")?.value;
  const yearsOfService = yearsRaw === "" || yearsRaw === undefined ? 0 : parseFloat(yearsRaw);
  const position = document.getElementById("addPositionSelect")?.value.trim();
  const company = resolveCanonicalCompanyName(document.getElementById("addCompanySelect")?.value.trim());
  const email = document.getElementById("addEmail")?.value.trim() || "";
  const phone = sanitizePhoneInput(document.getElementById("addPhone")?.value.trim() || "");
  const summary = document.getElementById("addSummary")?.value.trim() || "";

  if (!isValidPersonName(name)) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertInvalidPersonName"), type: "warning" });
    return;
  }
  if (email && !isValidEmailAddress(email)) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertInvalidEmail"), type: "warning" });
    return;
  }
  if (phone && !isValidPhoneNumber(phone)) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertInvalidPhone"), type: "warning" });
    return;
  }
  if (isNaN(yearsOfService) || yearsOfService < 0 || yearsOfService > 40) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertInvalidExperience"), type: "warning" });
    return;
  }
  if (birthDate && !isValidBirthDateRange(birthDate)) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertInvalidBirthDate"), type: "warning" });
    return;
  }

  const isDuplicate = candidates.find(item => 
    (item.name.toLowerCase() === name.toLowerCase() && item.birthDate === birthDate) ||
    (email && item.email && item.email.toLowerCase() === email.toLowerCase()) ||
    (phone && item.phone && item.phone === phone)
  );

  if (isDuplicate) {
    const proceed = await showConfirmDialog({
      title: t("confirmDuplicateTitle"),
      message: t("confirmDuplicateMsg").replace("{name}", isDuplicate.name).replace("{birthDate}", isDuplicate.birthDate || "-").replace("{contact}", isDuplicate.phone || isDuplicate.email || "-").replace("{id}", isDuplicate.id),
      confirmText: t("btnKeepSaving"),
      cancelText: t("btnCancel"),
      type: "warning"
    });
    if (!proceed) {
      return;
    }
  }

  const nowStr = formatTimestamp(new Date());
  const newRecs = [];
  if (company && position) {
    newRecs.push({
      id: `REC-${Date.now().toString().slice(-4)}`,
      company,
      position,
      statusCode: 10,
      consultantName: activeUser.name,
      timestamp: nowStr,
      notes: "Initial entry recommendation.",
      isActive: true
    });
  }

  const uploadedCv = pendingUploadedCvData && pendingUploadedCvData.mode === "add" ? pendingUploadedCvData : null;
  const parsedExtra = uploadedCv?.parsed || {};
  const mergedSkills = Array.isArray(parsedExtra.skills) && parsedExtra.skills.length > 0
    ? parsedExtra.skills
    : (position ? [position] : []);

  const candidateId = generateUniqueCandidateId();
  let fileKey = uploadedCv?.fileDataUrl ? `cv_${candidateId}_v1_${Date.now()}` : null;
  if (fileKey && uploadedCv.fileDataUrl && typeof CvFileDB !== "undefined") {
    const savedToDb = await CvFileDB.saveFile(fileKey, uploadedCv.fileDataUrl);
    if (!savedToDb) fileKey = null;
  }

  const newRecord = {
    id: candidateId,
    name,
    nationality,
    gender,
    birthDate,
    education,
    educationStatus,
    language,
    yearsOfService,
    recommendedPosition: position || "",
    recommendedCompany: company || "",
    entryTime: nowStr,
    email,
    phone,
    whatsapp: phone,
    domicile: parsedExtra.domicile || "Indonesia",
    salaryExpectation: parsedExtra.salaryExpectation || "Negotiable",
    currentSalary: "-",
    availability: "Immediate",
    ownerId: activeUser.id,
    ownerName: activeUser.name,
    skills: mergedSkills,
    tags: ["New Entry", ...(uploadedCv ? ["CV Auto-Parsed"] : [])],
    summary,
    workHistory: Array.isArray(parsedExtra.workHistory) && parsedExtra.workHistory.length > 0 ? parsedExtra.workHistory : undefined,
    educationHistory: Array.isArray(parsedExtra.educationHistory) && parsedExtra.educationHistory.length > 0 ? parsedExtra.educationHistory : undefined,
    cvVersions: uploadedCv ? [{
      version: `v1 (${uploadedCv.fileName})`,
      fileName: uploadedCv.fileName,
      fileType: uploadedCv.fileType || "application/octet-stream",
      fileSize: uploadedCv.fileSize,
      fileKey: fileKey,
      fileDataUrl: uploadedCv.fileDataUrl,
      uploadedAt: nowStr,
      uploadedBy: activeUser.name,
      content: `[Uploaded CV File: ${uploadedCv.fileName}]\n\n${uploadedCv.rawText}`
    }] : undefined,
    isUnviewed: true,
    recommendations: newRecs
  };

  candidates.unshift(newRecord);
  addAuditLog("CREATE_CANDIDATE", `Candidate ${name}`, `Added new candidate profile${uploadedCv ? ` via CV (${uploadedCv.fileName})` : ""}`);
  saveCandidates(candidates);
  e.target.reset();
  resetCvUploadUi("add");
  document.getElementById("addCandidateModal")?.close();
  currentPage = 1;
  renderAllViews();
  showToast(`${t("msgCandidateAdded")} ${name}`);
}

/**
 * 10. BULK CSV IMPORT & EXPORT (RL-22, RL-23)
 */

/**
 * 11. NOTIFICATIONS POPOVER (NT-01, NT-02)
 */
function renderNotifications() {
  const notifList = document.getElementById("notifListContainer");
  const badgeEl = document.getElementById("notifUnreadBadge");
  if (!notifList || !badgeEl) return;

  const unreadCount = notifications.filter(n => !n.read).length;
  badgeEl.textContent = unreadCount;
  badgeEl.style.display = unreadCount > 0 ? "flex" : "none";

  notifList.innerHTML = notifications.map(n => `
    <div class="notif-item ${n.read ? '' : 'unread'}" data-notif-id="${escapeHtml(n.id)}" role="button" tabindex="0">
      <div class="notif-item-title">${escapeHtml(n.title)}</div>
      <div class="notif-item-desc">${escapeHtml(n.message)}</div>
      <div class="notif-item-time">${escapeHtml(n.time || n.timestamp || "")}</div>
    </div>
  `).join("");

  notifList.querySelectorAll(".notif-item").forEach(item => {
    const activateNotif = () => {
      const nid = item.getAttribute("data-notif-id");
      const targetNotif = notifications.find(n => n.id === nid);
      if (targetNotif) {
        targetNotif.read = true;
        saveNotifications(notifications);
        renderNotifications();
        document.getElementById("notifDropdown")?.classList.remove("open");
        if (targetNotif.candidateId) {
          openCandidateProfileModal(targetNotif.candidateId);
        }
      }
    };
    item.addEventListener("click", activateNotif);
    item.addEventListener("keydown", ev => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        activateNotif();
      }
    });
  });
}

/**
 * 12. SECONDARY WORKSPACE VIEWS & ADVANCED ATS MODULES
 */
function renderSecondaryViews(forceAll = false) {
  renderNotifications();
  renderUserManagementList();
  applyUsageModeUI();
  if (forceAll || currentView === "recList") {
    renderConsultantBusinessHub();
    renderWarrantyTracker();
  }
  if (forceAll || currentView === "clientList" || currentView === "careerPortal") {
    renderClientCompaniesView();
    renderCareerPortal();
  }
  if (forceAll || currentView === "pipelineReport") {
    renderAdvancedAnalytics();
  }
  if (forceAll || currentView === "auditLogs") {
    renderAuditLogsView();
  }
  if (forceAll || currentView === "settings") {
    renderMasterDataLists();
    syncSystemSettingsInputs();
  }
  if (forceAll || currentView === "interviewCalendar") {
    renderInterviewCalendar();
  }
  syncTableResponsiveLabels();
}

/**
 * 12A. CONSULTANT BUSINESS & LEADERBOARD (CB-01, CB-02, CB-03)
 */
function switchCbTab(tabKey) {
  const btnRecs = document.getElementById("tabBtnCbRecs");
  const btnLeader = document.getElementById("tabBtnCbLeaderboard");
  const btnWarranty = document.getElementById("tabBtnCbWarranty");
  const paneRecs = document.getElementById("paneCbRecs");
  const paneLeader = document.getElementById("paneCbLeaderboard");
  const paneWarranty = document.getElementById("paneCbWarranty");

  btnRecs?.classList.toggle("active", tabKey === "recs");
  btnLeader?.classList.toggle("active", tabKey === "leaderboard");
  btnWarranty?.classList.toggle("active", tabKey === "warranty");

  if (paneRecs) paneRecs.style.display = tabKey === "recs" ? "block" : "none";
  if (paneLeader) paneLeader.style.display = tabKey === "leaderboard" ? "block" : "none";
  if (paneWarranty) paneWarranty.style.display = tabKey === "warranty" ? "block" : "none";

  if (tabKey === "warranty") {
    renderWarrantyTracker();
  }
  syncTableResponsiveLabels();
}

function isConsultantMatch(recordName, targetFullName, recordUserId = null, targetUserId = null) {
  if (recordUserId && targetUserId && recordUserId === targetUserId) return true;
  const recNorm = String(recordName || "").trim().toLowerCase();
  const targetNorm = String(targetFullName || "").trim().toLowerCase();
  if (!recNorm || !targetNorm) return false;
  if (recNorm === targetNorm) return true;
  const recParts = recNorm.split(/\s+/);
  const targetParts = targetNorm.split(/\s+/);
  if (recParts.length === 1 && recParts[0] === targetParts[0]) {
    const sameFirstCount = (USERS || []).filter(u => String(u.name || "").trim().toLowerCase().split(/\s+/)[0] === targetParts[0]).length;
    return sameFirstCount <= 1;
  }
  return false;
}

function renderConsultantBusinessHub() {
  // Populate Company Filter
  const compFilter = document.getElementById("cbFilterCompany");
  if (compFilter && compFilter.children.length <= 1) {
    compFilter.innerHTML = `<option value="all">${t("optAllCompanies")}</option>` + masterCompanies.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  }

  const selectedCons = document.getElementById("cbFilterConsultant")?.value || "all";
  const selectedComp = document.getElementById("cbFilterCompany")?.value || "all";
  const selectedStatus = document.getElementById("cbFilterStatus")?.value || "all";

  // Flatten all recommendations
  const allRecs = [];
  candidates.forEach(c => {
    (c.recommendations || []).forEach(r => {
      allRecs.push({ candidate: c, rec: r });
    });
  });

  // Calculate Monthly Targets & KPIs (CB-02)
  const targetUser = selectedCons === "all" ? (activeUser.name || "Rina Wijaya") : selectedCons;
  const targetUserObj = USERS.find(u => u.name.toLowerCase() === targetUser.toLowerCase());
  const userCandidates = candidates.filter(c => isConsultantMatch(c.ownerName || "Rina Wijaya", targetUser, c.ownerId, targetUserObj?.id));
  const userRecs = allRecs.filter(item => isConsultantMatch(item.rec.consultantName || "Rina", targetUser, item.rec.consultantId, targetUserObj?.id));
  
  const countNewAdded = userCandidates.length;
  const countSubmitted = userRecs.length;
  const countInterviews = userRecs.filter(item => [20, 21, 22].includes(item.rec.statusCode)).length;
  const countEntryHires = userRecs.filter(item => [40, 41].includes(item.rec.statusCode)).length;

  const targetKpiBox = document.getElementById("consultantTargetKpis");
  if (targetKpiBox) {
    targetKpiBox.innerHTML = `
      <div class="kpi-card">
        <div>${t("kpiNewTalents")}</div>
        <div class="kpi-num">${countNewAdded} <span style="font-size:12px; font-weight:normal; color:var(--text-muted);">/ Target 10</span></div>
        <div class="dist-bar-track" style="margin-top:6px;"><div class="dist-bar-fill" style="width: ${Math.min(100, Math.round((countNewAdded / 10) * 100))}%;"></div></div>
      </div>
      <div class="kpi-card">
        <div>${t("kpiClientSubmissions")}</div>
        <div class="kpi-num">${countSubmitted} <span style="font-size:12px; font-weight:normal; color:var(--text-muted);">/ Target 12</span></div>
        <div class="dist-bar-track" style="margin-top:6px;"><div class="dist-bar-fill" style="width: ${Math.min(100, Math.round((countSubmitted / 12) * 100))}%;"></div></div>
      </div>
      <div class="kpi-card">
        <div>${t("kpiInterviewsArranged")}</div>
        <div class="kpi-num">${countInterviews} <span style="font-size:12px; font-weight:normal; color:var(--text-muted);">/ Target 5</span></div>
        <div class="dist-bar-track" style="margin-top:6px;"><div class="dist-bar-fill" style="width: ${Math.min(100, Math.round((countInterviews / 5) * 100))}%;"></div></div>
      </div>
      <div class="kpi-card">
        <div>${t("kpiPlacementsEntry")}</div>
        <div class="kpi-num" style="color: var(--success-color);">${countEntryHires} <span style="font-size:12px; font-weight:normal; color:var(--text-muted);">/ Target 2</span></div>
        <div class="dist-bar-track" style="margin-top:6px;"><div class="dist-bar-fill" style="width: ${Math.min(100, Math.round((countEntryHires / 2) * 100))}%; background-color: var(--success-color);"></div></div>
      </div>
    `;
  }

  // Filter Recommendations Table
  const filteredRecs = allRecs.filter(item => {
    if (selectedCons !== "all" && !isConsultantMatch(item.rec.consultantName || "", selectedCons, item.rec.consultantId, targetUserObj?.id)) return false;
    if (selectedComp !== "all" && item.rec.company !== selectedComp) return false;
    if (selectedStatus === "failed") {
      if (!STATUS_CODES[item.rec.statusCode]?.isFailed) return false;
    } else if (selectedStatus !== "all" && String(item.rec.statusCode) !== selectedStatus) {
      return false;
    }
    return true;
  });

  const recTbody = document.getElementById("globalRecTableBody");
  if (recTbody) {
    if (filteredRecs.length === 0) {
      recTbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 20px; color: var(--text-muted);">${t("emptyTable")}</td></tr>`;
    } else {
      recTbody.innerHTML = filteredRecs.map(item => `
        <tr>
          <th scope="row"><button type="button" class="candidate-link" data-profile-cid="${escapeHtml(item.candidate.id)}">${escapeHtml(item.candidate.name)}</button></th>
          <td>${escapeHtml(item.rec.position)}</td>
          <td><strong>${escapeHtml(item.rec.company)}</strong></td>
          <td>
            <span class="status-count-badge" style="${STATUS_CODES[item.rec.statusCode]?.isFailed ? 'background-color: var(--danger-dot); color: #ffffff;' : ''}">
              ${item.rec.statusCode}
            </span>
            <small style="display:block; font-size:10px; color:var(--text-muted);">${getStatusName(item.rec.statusCode)}</small>
          </td>
          <td>${escapeHtml(item.rec.consultantName || "Rina")}</td>
          <td>${escapeHtml(item.rec.timestamp)}</td>
          <td style="text-align: left;">
            ${item.rec.reason ? `<em>[${escapeHtml(item.rec.reason)}]</em> ` : ""}
            ${escapeHtml(item.rec.notes || "-")}
          </td>
        </tr>
      `).join("");
    }
    if (recTbody.dataset.profileBound !== "1") {
      recTbody.dataset.profileBound = "1";
      recTbody.addEventListener("click", ev => {
        const btn = ev.target.closest("[data-profile-cid]");
        if (!btn) return;
        const cid = btn.getAttribute("data-profile-cid");
        if (cid) openCandidateProfileModal(cid);
      });
    }
  }

  // Render Team Leaderboard (CB-03)
  const leaderTbody = document.getElementById("teamLeaderboardTableBody");
  if (leaderTbody) {
    const activeStaff = USERS.filter(u => u.role === "consultant" || u.role === "manager");
    leaderTbody.innerHTML = activeStaff.map(staff => {
      const staffCandidates = candidates.filter(c => isConsultantMatch(c.ownerName || "", staff.name, c.ownerId, staff.id));
      const staffRecs = allRecs.filter(item => isConsultantMatch(item.rec.consultantName || "", staff.name, item.rec.consultantId, staff.id));
      const staffInterviews = staffRecs.filter(item => [20, 21, 22].includes(item.rec.statusCode)).length;
      const staffHires = staffRecs.filter(item => [40, 41].includes(item.rec.statusCode)).length;
      const convRate = staffRecs.length > 0 ? Math.round((staffHires / staffRecs.length) * 100) : 0;
      const targetPercent = Math.min(120, Math.round(((staffHires * 1.5 + staffInterviews * 0.5) / 5) * 100));

      return `
        <tr>
          <th scope="row"><strong>${escapeHtml(staff.name)}</strong></th>
          <td>${escapeHtml(staff.roleName)}</td>
          <td><span class="status-count-badge">${staffCandidates.length}</span></td>
          <td>${staffRecs.length}</td>
          <td>${staffInterviews}</td>
          <td><strong style="color: var(--success-color);">${staffHires}</strong></td>
          <td>${convRate}%</td>
          <td>
            <span style="font-weight: 700; color: ${targetPercent >= 100 ? 'var(--success-color)' : 'var(--text-primary)'};">
              ${targetPercent}%
            </span>
          </td>
        </tr>
      `;
    }).join("");
  }
}

/**
 * 12B. CLIENT COMPANIES DIRECTORY (Synced with Master Data, Open Jobs & Active Candidates)
 */
function renderClientCompaniesView() {
  const clientTbody = document.getElementById("clientCompaniesTableBody");
  if (!clientTbody) return;

  const isClientRole = activeUser.role === "client" && activeUser.clientCompany;
  const searchQuery = (document.getElementById("clientDirSearchInput")?.value || "").trim().toLowerCase();
  const companyMap = {};

  const ensureCompanyEntry = (rawName) => {
    const clean = String(rawName || "").trim();
    if (!clean) return null;
    if (isClientRole && clean.toLowerCase() !== activeUser.clientCompany.toLowerCase()) {
      return null;
    }
    const key = clean.toLowerCase();
    if (!companyMap[key]) {
      companyMap[key] = {
        name: resolveCanonicalCompanyName(clean),
        openJobsCount: 0,
        activeCandidates: new Set(),
        totalRecs: 0,
        roles: new Set(),
        latest: ""
      };
    }
    return companyMap[key];
  };

  // 1. Seed from Master Companies
  (masterCompanies || []).forEach(comp => ensureCompanyEntry(comp));

  // 2. Merge Open Jobs from Career Portal
  (openJobs || []).forEach(job => {
    const entry = ensureCompanyEntry(job.company);
    if (!entry) return;
    if ((job.status || "Active").toLowerCase() !== "closed") {
      entry.openJobsCount += 1;
    }
    if (job.title) entry.roles.add(job.title);
    const posted = String(job.postedDate || "").trim();
    if (posted && (!entry.latest || posted > entry.latest)) {
      entry.latest = posted;
    }
  });

  // 3. Merge Non-Deleted Candidates & Recommendations
  (candidates || []).forEach(c => {
    if (c.isDeleted) return;
    (c.recommendations || []).forEach(r => {
      const entry = ensureCompanyEntry(r.company);
      if (!entry) return;
      entry.totalRecs += 1;
      const stMeta = STATUS_CODES[r.statusCode];
      const isActiveRec = r.isActive !== false && !(stMeta && stMeta.isFailed);
      if (isActiveRec) {
        entry.activeCandidates.add(c.id);
      }
      if (r.position) entry.roles.add(r.position);
      const ts = String(r.timestamp || "").trim();
      if (ts && (!entry.latest || ts > entry.latest)) {
        entry.latest = ts;
      }
    });
  });

  const rows = Object.values(companyMap)
    .filter(info => {
      if (!searchQuery) return true;
      const haystack = `${info.name} ${[...info.roles].join(" ")}`.toLowerCase();
      return haystack.includes(searchQuery);
    })
    .sort((a, b) => (b.latest || "").localeCompare(a.latest || "") || a.name.localeCompare(b.name));

  if (rows.length === 0) {
    clientTbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 36px 16px; color: var(--text-muted); font-size: 13px;">
          ${t("emptyClientList")}
        </td>
      </tr>
    `;
    return;
  }

  clientTbody.innerHTML = rows.map(info => {
    const rolesPreview = [...info.roles];
    const rolesText = rolesPreview.length > 0
      ? rolesPreview.slice(0, 4).map(r => escapeHtml(r)).join(" • ") + (rolesPreview.length > 4 ? ` (+${rolesPreview.length - 4})` : "")
      : `<span style="color: var(--text-muted);">-</span>`;
    return `
      <tr>
        <th scope="row"><strong>${escapeHtml(info.name)}</strong></th>
        <td><span class="client-stat-pill ${info.openJobsCount > 0 ? "has-items" : ""}">${info.openJobsCount}</span></td>
        <td>
          <span class="client-stat-pill ${info.activeCandidates.size > 0 ? "has-items" : ""}">${info.activeCandidates.size}</span>
          ${info.totalRecs > info.activeCandidates.size ? `<small style="display:block; font-size:10.5px; color:var(--text-muted);">(${info.totalRecs} total)</small>` : ""}
        </td>
        <td style="text-align: left;">${rolesText}</td>
        <td>${escapeHtml(info.latest || "-")}</td>
        <td>
          <div class="client-row-actions">
            <button type="button" class="btn-outlined" style="height: 26px; font-size: 11px; padding: 0 9px;" data-client-action="jobs" data-company="${escapeHtml(info.name)}">${t("btnViewClientJobs")}</button>
            <button type="button" class="btn-outlined" style="height: 26px; font-size: 11px; padding: 0 9px;" data-client-action="candidates" data-company="${escapeHtml(info.name)}">${t("btnViewClientCandidates")}</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
  if (clientTbody.dataset.clientBound !== "1") {
    clientTbody.dataset.clientBound = "1";
    clientTbody.addEventListener("click", ev => {
      const btn = ev.target.closest("[data-client-action]");
      if (!btn) return;
      const action = btn.getAttribute("data-client-action");
      const comp = btn.getAttribute("data-company") || "";
      if (action === "jobs") jumpToClientJobs(comp);
      else if (action === "candidates") jumpToClientCandidates(comp);
    });
  }
  syncTableResponsiveLabels();
}

async function openAddClientDirectDialog() {
  if (activeUser.role === "client") return;
  const res = await showInputDialog({
    title: t("dialogAddClientTitle"),
    message: t("dialogAddClientMsg"),
    fields: [
      {
        name: "companyName",
        type: "text",
        label: t("lblClientCompany"),
        placeholder: t("phNewClientName"),
        required: true
      }
    ],
    confirmText: t("btnAddCompany"),
    cancelText: t("btnCancel"),
    type: "info"
  });
  if (!res || !res.companyName) return;
  const val = res.companyName.trim();
  if (!val) return;
  const exists = masterCompanies.some(c => c.toLowerCase() === val.toLowerCase());
  if (exists) {
    showToast(`Client company "${val}" already exists.`);
    return;
  }
  masterCompanies.push(val);
  saveMasterCompanies(masterCompanies);
  addAuditLog("ADD_CLIENT_COMPANY", `Client ${val}`, `Added partner client company from Client Directory`);
  syncMasterDatalists();
  renderMasterDataLists();
  renderClientCompaniesView();
  renderCareerPortal();
  showToast(`Added client company: ${val}`);
}

function jumpToClientJobs(companyName) {
  switchWorkspaceView("clientList");
  switchClientSubtab("jobs");
  const filterComp = document.getElementById("careerFilterCompany");
  if (filterComp) {
    renderCareerPortal();
    const matchOpt = Array.from(filterComp.options).find(o => o.value.toLowerCase() === companyName.toLowerCase());
    filterComp.value = matchOpt ? matchOpt.value : "all";
    renderCareerPortal();
  }
}

function jumpToClientCandidates(companyName) {
  switchWorkspaceView("resumeLib");
  const advComp = document.getElementById("advCompany");
  const advBox = document.getElementById("advSearchBox");
  if (advComp) {
    advComp.value = companyName;
  }
  if (advBox && !advBox.classList.contains("open")) {
    advBox.classList.add("open");
    applyTranslations();
  }
  currentPage = 1;
  renderResumeTable();
}

window.jumpToClientJobs = jumpToClientJobs;
window.jumpToClientCandidates = jumpToClientCandidates;

/**
 * 12C. ADVANCED DATA ANALYSIS & DEMOGRAPHICS (DA-01 s.d DA-05)
 */
function getAnalyticsScopedCandidates() {
  const range = document.getElementById("analyticsDateRange")?.value || "all";
  const baseList = candidates.filter(c => !c.isDeleted);
  if (range === "all") return baseList;

  const refNow = new Date();
  let cutoff = new Date(refNow.getFullYear(), 0, 1);
  if (range === "30d") {
    cutoff = new Date(refNow.getTime() - 30 * 86400000);
  } else if (range === "quarter") {
    cutoff = new Date(refNow.getTime() - 90 * 86400000);
  }

  return baseList.filter(c => {
    const datePart = String(c.entryTime || "").slice(0, 10);
    if (!datePart) return false;
    const d = new Date(`${datePart}T12:00:00`);
    return !isNaN(d.getTime()) && d >= cutoff;
  });
}

function getAnalyticsStageSummary(list) {
  return {
    totalRaw: list.length,
    totalDivisor: list.length || 1,
    countNew: list.filter(c => getStageTabForCode(computeCandidateBadge(c)) === "new").length,
    countPending: list.filter(c => getStageTabForCode(computeCandidateBadge(c)) === "pending").length,
    countPass: list.filter(c => getStageTabForCode(computeCandidateBadge(c)) === "pass").length,
    countInterview: list.filter(c => getStageTabForCode(computeCandidateBadge(c)) === "interview").length,
    countOffer: list.filter(c => getStageTabForCode(computeCandidateBadge(c)) === "offer").length,
    countEntry: list.filter(c => getStageTabForCode(computeCandidateBadge(c)) === "entry").length,
    countFailed: list.filter(c => getStageTabForCode(computeCandidateBadge(c)) === "failed").length
  };
}

function renderAdvancedAnalytics() {
  const funnelContainer = document.getElementById("funnelVisualContainer");
  const kpiContainer = document.getElementById("analyticsKpiContainer");
  const convPill = document.getElementById("funnelConversionPill");
  const peakPill = document.getElementById("inflowPeakPill");

  const scopedCandidates = getAnalyticsScopedCandidates();
  const s = getAnalyticsStageSummary(scopedCandidates);
  const totalRaw = s.totalRaw;
  const total = s.totalDivisor;
  const isId = currentLang !== "en";

  const activeCount = s.countPending + s.countPass + s.countInterview + s.countOffer;
  const activePct = totalRaw > 0 ? Math.round((activeCount / totalRaw) * 100) : 0;
  const entryPct = totalRaw > 0 ? Math.round((s.countEntry / totalRaw) * 100) : 0;
  const failedPct = totalRaw > 0 ? Math.round((s.countFailed / totalRaw) * 100) : 0;

  if (convPill) {
    convPill.textContent = isId ? `Konversi Entry: ${entryPct}%` : `Entry Rate: ${entryPct}%`;
  }

  if (kpiContainer) {
    kpiContainer.innerHTML = `
      <div class="analytics-kpi-card">
        <div class="analytics-kpi-top">
          <span class="analytics-kpi-label">${escapeHtml(t("kpiTotalBank"))}</span>
          <span class="analytics-kpi-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </span>
        </div>
        <div class="analytics-kpi-num">${totalRaw}</div>
        <div class="analytics-kpi-meta">${isId ? `${s.countNew} kandidat baru (Kode 0)` : `${s.countNew} new candidates (Code 0)`}</div>
      </div>

      <div class="analytics-kpi-card analytics-kpi-accent">
        <div class="analytics-kpi-top">
          <span class="analytics-kpi-label">${escapeHtml(t("kpiActivePipeline"))}</span>
          <span class="analytics-kpi-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
          </span>
        </div>
        <div class="analytics-kpi-num">${activeCount}</div>
        <div class="analytics-kpi-meta">${activePct}% ${isId ? "dari total talenta" : "of total talent"}</div>
      </div>

      <div class="analytics-kpi-card analytics-kpi-success">
        <div class="analytics-kpi-top">
          <span class="analytics-kpi-label">${escapeHtml(t("kpiSuccessPlacements"))}</span>
          <span class="analytics-kpi-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </span>
        </div>
        <div class="analytics-kpi-num">${s.countEntry}</div>
        <div class="analytics-kpi-meta">${isId ? `Rasio konversi ${entryPct}%` : `Conversion rate ${entryPct}%`}</div>
      </div>

      <div class="analytics-kpi-card analytics-kpi-danger">
        <div class="analytics-kpi-top">
          <span class="analytics-kpi-label">${escapeHtml(t("kpiRejectionsFailed"))}</span>
          <span class="analytics-kpi-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
          </span>
        </div>
        <div class="analytics-kpi-num">${s.countFailed}</div>
        <div class="analytics-kpi-meta">${failedPct}% ${isId ? "gagal / mundur" : "failed / withdrew"}</div>
      </div>
    `;
  }

  if (funnelContainer) {
    const funnelSteps = [
      { code: "0", name: isId ? "Kandidat Baru" : "New Candidate", count: s.countNew, tone: "lime" },
      { code: "10–11", name: isId ? "Menunggu Klien" : "Pending Client", count: s.countPending, tone: "slate" },
      { code: "12", name: isId ? "Lolos Seleksi CV" : "Original Resume Pass", count: s.countPass, tone: "slate" },
      { code: "20–22", name: isId ? "Tahap Wawancara" : "Interview Stages", count: s.countInterview, tone: "slate" },
      { code: "30–31", name: isId ? "Penawaran (Offer)" : "Offer Issued / Accepted", count: s.countOffer, tone: "slate" },
      { code: "40–41", name: isId ? "Diterima / Masuk" : "Onboarded / Entry", count: s.countEntry, tone: "success" }
    ];

    funnelContainer.innerHTML = funnelSteps.map(step => {
      const pct = totalRaw > 0 ? Math.round((step.count / total) * 100) : 0;
      const barWidth = step.count > 0 ? Math.max(4, pct) : 0;
      return `
        <div class="funnel-row-v2">
          <div class="funnel-stage-meta">
            <span class="funnel-code-badge">${step.code}</span>
            <span class="funnel-stage-name">${escapeHtml(step.name)}</span>
          </div>
          <div class="funnel-track-v2" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(step.name)}">
            <div class="funnel-fill-v2 funnel-tone-${step.tone}" style="width: ${barWidth}%;"></div>
          </div>
          <div class="funnel-value-v2">
            <strong>${step.count}</strong>
            <span>${pct}%</span>
          </div>
        </div>
      `;
    }).join("");
  }

  // Monthly Talent Inflow Chart (Dynamic last 6 months + human-readable labels)
  const inflowContainer = document.getElementById("monthlyInflowContainer");
  if (inflowContainer) {
    const monthNamesId = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    const monthNamesEn = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthNames = isId ? monthNamesId : monthNamesEn;

    const now = new Date();
    const monthCounts = {};
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      monthCounts[ym] = 0;
    }

    scopedCandidates.forEach(c => {
      const ym = String(c.entryTime || "").slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(ym)) {
        monthCounts[ym] = (monthCounts[ym] || 0) + 1;
      }
    });

    const orderedMonths = Object.keys(monthCounts).sort().slice(-6);
    const maxMonthCount = Math.max(1, ...orderedMonths.map(m => monthCounts[m]));
    const peakCount = Math.max(0, ...orderedMonths.map(m => monthCounts[m]));

    if (peakPill) {
      peakPill.textContent = peakCount > 0
        ? (isId ? `Puncak: ${peakCount}/bln` : `Peak: ${peakCount}/mo`)
        : (isId ? "Belum ada data" : "No data yet");
    }

    inflowContainer.innerHTML = orderedMonths.map(m => {
      const cnt = monthCounts[m] || 0;
      const heightPct = cnt > 0 ? Math.max(10, Math.round((cnt / maxMonthCount) * 100)) : 0;
      const [yr, mo] = m.split("-");
      const label = `${monthNames[parseInt(mo, 10) - 1] || mo} '${yr.slice(2)}`;
      const isPeak = cnt > 0 && cnt === peakCount;
      return `
        <div class="inflow-col-v2 ${isPeak ? "is-peak" : ""}">
          <span class="inflow-val-v2 ${cnt === 0 ? "is-zero" : ""}">${cnt}</span>
          <div class="inflow-track-v2" title="${label}: ${cnt}">
            <div class="inflow-fill-v2" style="height: ${heightPct}%;"></div>
          </div>
          <span class="inflow-month-v2">${label}</span>
        </div>
      `;
    }).join("");
  }

  // Demographics & Breakdown Helpers
  const emptyMsg = (txt) => `<div class="analytics-empty-state">${escapeHtml(txt)}</div>`;

  const eduCounts = { undergraduate: 0, master: 0, diploma: 0, doctorate: 0 };
  const eduLabels = {
    undergraduate: isId ? "Sarjana (S1)" : "Bachelor (S1)",
    master: isId ? "Magister (S2)" : "Master (S2)",
    diploma: isId ? "Diploma (D3/D4)" : "Diploma (D3/D4)",
    doctorate: isId ? "Doktor (S3)" : "Doctorate (S3)"
  };
  const natCounts = {};
  const companyCounts = {};
  const failedCodes = [19, 29, 39, 49, 90, 91];
  const failedCounts = Object.fromEntries(failedCodes.map(code => [code, 0]));
  const consultantStats = {};

  scopedCandidates.forEach(c => {
    const edu = (c.education || "").toLowerCase();
    if (eduCounts[edu] !== undefined) eduCounts[edu]++;

    const nat = (c.nationality || "").trim() || (isId ? "Belum diisi" : "Unspecified");
    natCounts[nat] = (natCounts[nat] || 0) + 1;

    const owner = c.ownerName || "AUL SuperAdmin";
    if (!consultantStats[owner]) consultantStats[owner] = { handled: 0, placed: 0 };
    consultantStats[owner].handled++;
    const badge = computeCandidateBadge(c);
    if (getStageTabForCode(badge) === "entry") {
      consultantStats[owner].placed++;
    }
    if (failedCounts[badge] !== undefined) {
      failedCounts[badge]++;
    }

    (c.recommendations || []).forEach(r => {
      const comp = r.company || (isId ? "Lainnya" : "Other");
      companyCounts[comp] = (companyCounts[comp] || 0) + 1;
    });
  });

  const distEdu = document.getElementById("distEducationContainer");
  if (distEdu) {
    if (totalRaw === 0) {
      distEdu.innerHTML = emptyMsg(isId ? "Belum ada data pendidikan kandidat." : "No education data yet.");
    } else {
      distEdu.innerHTML = Object.entries(eduCounts).map(([key, count]) => {
        const p = Math.round((count / total) * 100);
        return `
          <div class="dist-bar-item">
            <div class="dist-bar-meta"><span>${escapeHtml(eduLabels[key] || key)}</span><span class="tabular-num">${count} (${p}%)</span></div>
            <div class="dist-bar-track"><div class="dist-bar-fill" style="width: ${count > 0 ? p : 0}%;"></div></div>
          </div>
        `;
      }).join("");
    }
  }

  const distNat = document.getElementById("distNationalityContainer");
  if (distNat) {
    const natEntries = Object.entries(natCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (!natEntries.length) {
      distNat.innerHTML = emptyMsg(isId ? "Belum ada data kewarganegaraan." : "No nationality data yet.");
    } else {
      distNat.innerHTML = natEntries.map(([key, count]) => {
        const p = Math.round((count / total) * 100);
        return `
          <div class="dist-bar-item">
            <div class="dist-bar-meta"><span>${escapeHtml(key)}</span><span class="tabular-num">${count} (${p}%)</span></div>
            <div class="dist-bar-track"><div class="dist-bar-fill dist-fill-slate" style="width: ${p}%;"></div></div>
          </div>
        `;
      }).join("");
    }
  }

  const distComp = document.getElementById("distCompaniesContainer");
  if (distComp) {
    const topComps = Object.entries(companyCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (!topComps.length) {
      distComp.innerHTML = emptyMsg(isId ? "Belum ada rekomendasi ke perusahaan klien." : "No client recommendations yet.");
    } else {
      const maxComp = Math.max(1, topComps[0][1]);
      distComp.innerHTML = topComps.map(([key, count]) => {
        const p = Math.round((count / maxComp) * 100);
        return `
          <div class="dist-bar-item">
            <div class="dist-bar-meta"><strong>${escapeHtml(key)}</strong><span class="tabular-num">${count} ${isId ? "rek." : "recs"}</span></div>
            <div class="dist-bar-track"><div class="dist-bar-fill dist-fill-success" style="width: ${p}%;"></div></div>
          </div>
        `;
      }).join("");
    }
  }

  const distFailedAndCons = document.getElementById("distFailedAndConsContainer");
  if (distFailedAndCons) {
    const failedRows = failedCodes
      .map(code => ({ code, label: getStatusName(code), count: failedCounts[code] || 0 }))
      .filter(item => item.count > 0);

    const failedHtml = failedRows.length > 0
      ? failedRows.map(item => `
          <div class="dist-bar-item">
            <div class="dist-bar-meta"><span>${item.code} • ${escapeHtml(item.label)}</span><span class="tabular-num">${item.count}</span></div>
            <div class="dist-bar-track"><div class="dist-bar-fill dist-fill-danger" style="width: ${Math.max(8, Math.round((item.count / total) * 100))}%;"></div></div>
          </div>
        `).join("")
      : emptyMsg(isId ? "Tidak ada kandidat gagal pada rentang ini." : "No failed candidates in this range.");

    const consEntries = Object.entries(consultantStats)
      .sort((a, b) => b[1].placed - a[1].placed || b[1].handled - a[1].handled)
      .slice(0, 4);

    const consHtml = consEntries.length > 0
      ? consEntries.map(([name, st]) => `
          <div class="dist-bar-item">
            <div class="dist-bar-meta"><strong>${escapeHtml(name)}</strong><span class="tabular-num">${st.placed} ${isId ? "masuk" : "hired"} / ${st.handled} total</span></div>
            <div class="dist-bar-track"><div class="dist-bar-fill dist-fill-slate" style="width: ${Math.max(8, Math.round((st.handled / total) * 100))}%;"></div></div>
          </div>
        `).join("")
      : emptyMsg(isId ? "Belum ada aktivitas konsultan." : "No consultant activity yet.");

    distFailedAndCons.innerHTML = `
      <div class="analytics-mini-heading">${isId ? "Alasan Gagal (19/29/39/49/90/91)" : "Failed Reasons (19/29/39/49/90/91)"}</div>
      ${failedHtml}
      <div class="analytics-mini-heading" style="margin-top: 12px;">${isId ? "Performa Konsultan" : "Consultant Performance"}</div>
      ${consHtml}
    `;
  }
}

function exportAnalyticsCsv() {
  const scoped = getAnalyticsScopedCandidates();
  const s = getAnalyticsStageSummary(scoped);
  const total = s.totalDivisor;

  const rows = [
    ["Metric / Stage", "Count", "Percentage"],
    ["Total Talent Bank", s.totalRaw, "100%"],
    ["New Candidates (Code 0)", s.countNew, `${Math.round((s.countNew/total)*100)}%`],
    ["Pending Review (10, 11)", s.countPending, `${Math.round((s.countPending/total)*100)}%`],
    ["Resume Pass (12)", s.countPass, `${Math.round((s.countPass/total)*100)}%`],
    ["Interviews (20-22)", s.countInterview, `${Math.round((s.countInterview/total)*100)}%`],
    ["Offers (30, 31)", s.countOffer, `${Math.round((s.countOffer/total)*100)}%`],
    ["Hired / Entry (40, 41)", s.countEntry, `${Math.round((s.countEntry/total)*100)}%`],
    ["Failed / Resigned (x9, 90)", s.countFailed, `${Math.round((s.countFailed/total)*100)}%`]
  ];

  const csvContent = "\uFEFF" + rows.map(r => r.map(escapeCsvCell).join(",")).join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  triggerBlobDownload(blob, `Analytics_Pipeline_Summary_${new Date().toISOString().slice(0,10)}.csv`);
  showToast("Exported Analytics Summary CSV.");
}

/**
 * 12D. AUDIT LOGS VIEW
 */
function renderAuditLogsView() {
  const auditTbody = document.getElementById("auditLogsTableBody");
  if (auditTbody) {
    const logs = getStoredAuditLogs();
    auditTbody.innerHTML = logs.map(l => `
      <tr>
        <th scope="row"><code>${escapeHtml(l.id)}</code></th>
        <td><strong>${escapeHtml(l.action)}</strong></td>
        <td>${escapeHtml(l.entity)}</td>
        <td style="text-align: left;">${escapeHtml(l.details)}</td>
        <td>${escapeHtml(l.user)}</td>
        <td>${escapeHtml(l.timestamp)}</td>
      </tr>
    `).join("");
  }
}

/**
 * 12E. USER MANAGEMENT & ROLE PERMISSIONS (PG-01)
 */
function renderUserManagementList() {
  USERS = getStoredUsers();
  const userTbody = document.getElementById("settingsUserListTableBody");
  const activeSuperAdmins = USERS.filter(x => x.role === "superadmin" && x.active !== false).length;

  if (userTbody) {
    userTbody.innerHTML = USERS.map((u) => {
      const isSelf = activeUser && u.id === activeUser.id;
      const isLastSuperAdmin = u.role === "superadmin" && u.active !== false && activeSuperAdmins <= 1;
      const lockProtected = isSelf || isLastSuperAdmin;
      return `
      <tr>
        <th scope="row"><code>${escapeHtml(u.id)}</code></th>
        <td><strong>${escapeHtml(u.name)}</strong>${isSelf ? ` <small style="color:var(--text-muted);">(You)</small>` : ""}</td>
        <td><span class="status-count-badge">${escapeHtml(u.roleName)}</span></td>
        <td>${escapeHtml(u.email || "-")} ${u.clientCompany ? `<br><small style="color:var(--text-muted);">(Client: ${escapeHtml(u.clientCompany)})</small>` : ""}</td>
        <td>
          <span style="font-size: 11px; font-weight: 600; color: ${u.active !== false ? 'var(--success-color)' : 'var(--danger-dot)'};">
            ${u.active !== false ? '● Active' : '○ Inactive'}
          </span>
        </td>
        <td>
          <div style="display: flex; gap: 4px; justify-content: center; flex-wrap: wrap;">
            <button type="button" class="btn-outlined" style="padding: 2px 8px; font-size: 11px;" ${lockProtected && u.active !== false ? 'disabled title="Protected active Super Admin"' : ''} data-user-action="toggle" data-uid="${escapeHtml(u.id)}">
              ${u.active !== false ? 'Deactivate' : 'Activate'}
            </button>
            <button type="button" class="btn-outlined" style="padding: 2px 8px; font-size: 11px;" data-user-action="reset" data-uid="${escapeHtml(u.id)}">
              Reset Pwd
            </button>
            ${USERS.length > 1 && !lockProtected ? `
              <button type="button" class="btn-outlined" style="padding: 2px 8px; font-size: 11px; color: var(--danger-dot);" data-user-action="delete" data-uid="${escapeHtml(u.id)}" aria-label="Delete ${escapeHtml(u.name)}">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            ` : ''}
          </div>
        </td>
      </tr>
      `;
    }).join("");
    if (!userTbody.dataset.delegatedBound) {
      userTbody.dataset.delegatedBound = "1";
      userTbody.addEventListener("click", ev => {
        const btn = ev.target.closest("[data-user-action]");
        if (!btn || btn.disabled) return;
        const action = btn.getAttribute("data-user-action");
        const uid = btn.getAttribute("data-uid");
        if (action === "toggle") toggleUserStatus(uid);
        else if (action === "reset") resetUserPassword(uid);
        else if (action === "delete") deleteUser(uid);
      });
    }
  }

  // Update role selector dropdown in header (only active accounts can log in / switch)
  const roleSelect = document.getElementById("roleSelect");
  if (roleSelect) {
    const activeUsers = USERS.filter(u => u.active !== false);
    roleSelect.innerHTML = activeUsers.map(u => `
      <option value="${u.id}">${escapeHtml(u.name)} (${escapeHtml(u.role)})</option>
    `).join("");
    if (activeUser && activeUsers.some(u => u.id === activeUser.id)) {
      roleSelect.value = activeUser.id;
    } else if (activeUsers[0]) {
      activeUser = activeUsers[0];
      saveActiveUser(activeUser);
      roleSelect.value = activeUser.id;
    }
  }
}

function handleAddUser(e) {
  e.preventDefault();
  const name = document.getElementById("newUserName")?.value.trim();
  const email = document.getElementById("newUserEmail")?.value.trim();
  const role = document.getElementById("newUserRole")?.value || "consultant";
  const rawClientComp = document.getElementById("newUserClientCompany")?.value.trim() || "";
  const clientCompany = resolveCanonicalCompanyName(rawClientComp);

  if (!isValidPersonName(name)) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertInvalidPersonName"), type: "warning" });
    return;
  }
  if (!isValidEmailAddress(email)) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertInvalidEmail"), type: "warning" });
    return;
  }
  if (role === "client" && !clientCompany) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertClientCompanyRequired"), type: "warning" });
    return;
  }

  if (role === "client" && clientCompany && !masterCompanies.some(c => c.toLowerCase() === clientCompany.toLowerCase())) {
    masterCompanies.push(clientCompany);
    saveMasterCompanies(masterCompanies);
    syncMasterDatalists();
  }

  const roleNames = {
    consultant: "Consultant (Recruiter)",
    manager: "Team Manager",
    superadmin: "Super Admin (IT)",
    client: `Client HR (${clientCompany || 'External'})`
  };

  const newUser = {
    id: `USR-${Date.now().toString().slice(-4)}`,
    name,
    email,
    role,
    roleName: roleNames[role] || "Staff",
    avatar: name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase(),
    clientCompany: role === "client" ? clientCompany : undefined,
    active: true
  };

  USERS = getStoredUsers();
  USERS.push(newUser);
  saveUsers(USERS);
  addAuditLog("CREATE_USER", `User ${name}`, `Created user account with role ${role}`);
  e.target.reset();
  syncAddUserRoleFields();
  renderUserManagementList();
  renderClientCompaniesView();
  showToast(`Created user: ${name} (${role})`);
}

function toggleUserStatus(userId) {
  USERS = getStoredUsers();
  const target = USERS.find(u => u.id === userId);
  if (!target) return;

  const activeSuperAdmins = USERS.filter(x => x.role === "superadmin" && x.active !== false).length;
  const isSelf = activeUser && target.id === activeUser.id;
  const isLastSuperAdmin = target.role === "superadmin" && target.active !== false && activeSuperAdmins <= 1;

  if (target.active !== false && (isSelf || isLastSuperAdmin)) {
    showAlertDialog({
      title: t("alertAccessDenied"),
      message: t("alertCannotSelfDelete"),
      type: "danger"
    });
    return;
  }

  target.active = target.active === false ? true : false;
  saveUsers(USERS);
  addAuditLog("USER_STATUS_TOGGLE", `User ${target.name}`, `Set active status to ${target.active}`);
  renderUserManagementList();
  showToast(`User ${target.name} is now ${target.active ? 'Active' : 'Inactive'}`);
}

async function resetUserPassword(userId) {
  USERS = getStoredUsers();
  const target = USERS.find(u => u.id === userId);
  if (target) {
    const ok = await showConfirmDialog({
      title: t("dialogResetPasswordTitle"),
      message: t("dialogResetPasswordMsg").replace("{name}", target.name).replace("{email}", target.email),
      confirmText: t("btnSave"),
      cancelText: t("btnCancel"),
      type: "warning"
    });
    if (ok) {
      addAuditLog("RESET_PASSWORD", `User ${target.name}`, `Temporary password generated`);
      showToast(t("msgPasswordResetSent").replace("{email}", target.email));
    }
  }
}

async function deleteUser(userId) {
  USERS = getStoredUsers();
  const index = USERS.findIndex(u => u.id === userId);
  if (index >= 0) {
    const target = USERS[index];
    const activeSuperAdmins = USERS.filter(x => x.role === "superadmin" && x.active !== false).length;
    const isSelf = activeUser && target.id === activeUser.id;
    const isLastSuperAdmin = target.role === "superadmin" && target.active !== false && activeSuperAdmins <= 1;
    if (isSelf || isLastSuperAdmin) {
      await showAlertDialog({
        title: t("alertAccessDenied"),
        message: t("alertCannotSelfDelete"),
        type: "danger"
      });
      return;
    }

    const userName = target.name;
    const ok = await showConfirmDialog({
      title: t("dialogDeleteUserTitle"),
      message: t("dialogDeleteUserMsg").replace("{name}", userName),
      confirmText: t("btnDeletePermanent"),
      cancelText: t("btnCancel"),
      type: "danger"
    });
    if (ok) {
      const removed = USERS.splice(index, 1)[0];
      saveUsers(USERS);
      addAuditLog("DELETE_USER", `User ${removed.name}`, `Deleted user account`);
      renderUserManagementList();
      showToast(t("msgUserRemoved").replace("{name}", removed.name));
    }
  }
}

/**
 * 12F. CLIENT PORTAL ACTIONS (Phase 2 Client Experience)
 */
function clientApproveInterview(candidateId) {
  const c = candidates.find(item => item.id === candidateId);
  if (!c) return;
  const targetComp = activeUser.clientCompany;
  if (!targetComp) return;
  const rec = (c.recommendations || []).find(r => String(r.company || "").toLowerCase() === targetComp.toLowerCase());
  if (rec) {
    rec.statusCode = 12; // Original resume pass
    rec.notes = `Approved for interview by Client HR ${activeUser.name} (${targetComp}).`;
    addAuditLog("CLIENT_APPROVE", `Candidate ${c.name}`, `Client ${activeUser.name} approved CV for interview (Code 12)`);
    notifications.unshift({
      id: `NT-${Date.now()}`,
      title: "Client Approved CV for Interview!",
      message: `${targetComp} approved ${c.name} for ${rec.position}. Ready for interview scheduling.`,
      time: formatTimestamp(new Date()),
      read: false,
      candidateId: c.id
    });
    saveNotifications(notifications);
    saveCandidates(candidates);
    renderAllViews();
    showToast(`Approved interview for ${c.name} (Code 12)`);
  }
}

async function clientRejectResume(candidateId) {
  const c = candidates.find(item => item.id === candidateId);
  if (!c) return;
  const result = await showInputDialog({
    title: t("dialogClientRejectTitle"),
    message: t("dialogClientRejectMsg").replace("{name}", c.name),
    fields: [
      {
        name: "reason",
        type: "textarea",
        rows: 3,
        value: "Experience profile does not match current project requirements.",
        required: true
      }
    ],
    confirmText: t("btnConfirm"),
    cancelText: t("btnCancel"),
    type: "danger"
  });
  if (!result || !result.reason) return;
  const reason = result.reason;

  const targetComp = activeUser.clientCompany;
  if (!targetComp) return;
  const rec = (c.recommendations || []).find(r => String(r.company || "").toLowerCase() === targetComp.toLowerCase());
  if (rec) {
    rec.statusCode = 19; // Resume rejected
    rec.reason = reason.trim();
    rec.notes = `Rejected by Client ${activeUser.name}: ${reason.trim()}`;
    addAuditLog("CLIENT_REJECT", `Candidate ${c.name}`, `Client rejected CV. Reason: ${reason.trim()}`);
    notifications.unshift({
      id: `NT-${Date.now()}`,
      title: "Client Rejected CV",
      message: `${targetComp} rejected ${c.name}. Reason: ${reason.trim()}`,
      time: formatTimestamp(new Date()),
      read: false,
      candidateId: c.id
    });
    saveNotifications(notifications);
    saveCandidates(candidates);
    renderAllViews();
    showToast(t("msgCandidateRejected").replace("{name}", c.name));
  }
}

/**
 * 12G. INTERACTIVE DEMO SCENARIOS RUNNER (7 Clickable Scenarios)
 */
function runDemoScenario(index) {
  document.getElementById("demoGuideModal")?.close();

  switch (index) {
    case 1: {
      // Scenario 1: Rule 1 - Duplicate Active Block (Andi Candera at alauda)
      switchWorkspaceView("resumeLib");
      setTimeout(() => {
        openRecRepeatModal("CND-1001");
        setTimeout(() => {
          const compInput = document.getElementById("recRepeatCompany");
          if (compInput) {
            compInput.value = "alauda";
            compInput.dispatchEvent(new Event("input"));
          }
        }, 150);
      }, 200);
      break;
    }
    case 2: {
      // Scenario 2: Rule 2 - Recent Entry Block (Clarissa Wijaya code 40 at ByteDance)
      switchWorkspaceView("resumeLib");
      setTimeout(() => {
        openRecRepeatModal("CND-1004");
      }, 200);
      break;
    }
    case 3: {
      // Scenario 3: Rule 3 - Re-apply after failure requires justification (Fajar Nugroho at Mico World)
      switchWorkspaceView("resumeLib");
      setTimeout(() => {
        openRecRepeatModal("CND-1005");
        setTimeout(() => {
          const compInput = document.getElementById("recRepeatCompany");
          if (compInput) {
            compInput.value = "Mico World";
            compInput.dispatchEvent(new Event("input"));
          }
        }, 150);
      }, 200);
      break;
    }
    case 4: {
      // Scenario 4: Rule 4 - Cross-Consultant Manager Approval
      switchWorkspaceView("resumeLib");
      setTimeout(() => {
        const cnd = candidates.find(c => c.id === "CND-1002");
        if (cnd) cnd.ownerName = "Budi Hartono";
        openRecRepeatModal("CND-1002");
      }, 200);
      break;
    }
    case 5: {
      // Scenario 5: Client Portal Experience (David Chen at alauda)
      if (systemSettings.usageMode !== "multiuser") {
        setUsageMode("multiuser");
      }
      USERS = getStoredUsers();
      let clientDemoUser = USERS.find(u => u.id === "USR-04");
      if (!clientDemoUser) {
        clientDemoUser = {
          id: "USR-04",
          name: "David Chen",
          email: "david.chen@alauda.io",
          role: "client",
          roleName: "Client HR (alauda)",
          avatar: "DC",
          clientCompany: "alauda",
          active: true
        };
        USERS.push(clientDemoUser);
        saveUsers(USERS);
      } else {
        clientDemoUser.active = true;
        saveUsers(USERS);
      }
      renderUserManagementList();
      switchActiveUser("USR-04");
      switchWorkspaceView("resumeLib");
      showToast("Switched to Client Portal mode (HR alauda). Reviewing submitted CVs.");
      break;
    }
    case 6: {
      // Scenario 6: Offer Accepted (31) Auto-Closing Parallel Pipelines
      switchWorkspaceView("resumeLib");
      setTimeout(() => {
        openCandidateProfileModal("CND-1001");
        showToast("Select Code 31 (Offer Accepted) in Manage Recommendations to test auto-closing other pipelines.");
      }, 200);
      break;
    }
    case 7: {
      // Scenario 7: CSV Bulk Import & Duplicate Check
      switchWorkspaceView("resumeLib");
      setTimeout(() => {
        const modal = document.getElementById("importCsvModal");
        const pasteBox = document.getElementById("csvPasteInput");
        if (pasteBox) {
          pasteBox.value = [
            "Candidate Name,Nationality,Gender,Birth Date,Education,Language,Years of Service,Recommended Position,Recommended Company,Email,Phone,Summary",
            "Andi Candera,Indonesia,Male,2000-04-12,undergraduate,\"Indonesian, English\",9,Presales Lead,alauda,andi.c@example.id,+628123456701,Duplicate test record matching birthdate and name",
            "Siti Rahmawati,Indonesia,Female,1997-08-20,master,\"Indonesian, English\",6,Product Designer,Gojek,siti.r@example.id,+628198765432,New unique candidate for import test"
          ].join("\n");
        }
        modal?.showModal();
      }, 200);
      break;
    }
    case 8: {
      // Scenario 8: Public Career Portal & Candidate Self-Application (Fase 4A)
      switchWorkspaceView("careerPortal");
      setTimeout(() => {
        openApplyJobModal("JOB-01");
        setTimeout(() => {
          const nameInput = document.getElementById("applyFullName");
          const emailInput = document.getElementById("applyEmail");
          const phoneInput = document.getElementById("applyPhone");
          const yearsInput = document.getElementById("applyYears");
          const salaryInput = document.getElementById("applySalary");
          const coverInput = document.getElementById("applyCoverLetter");
          if (nameInput) nameInput.value = "Rian Pratama";
          if (emailInput) emailInput.value = "rian.pratama@cloudexpert.id";
          if (phoneInput) phoneInput.value = "+6281298765432";
          if (yearsInput) yearsInput.value = 8;
          if (salaryInput) salaryInput.value = "IDR 32,000,000";
          if (coverInput) coverInput.value = "8 years experience architecting Kubernetes clusters and multi-cloud solutions at tier-1 fintech.";
          showToast("Demo 8: Review application and click 'Submit Application' to ingest into Resume Lib!");
        }, 150);
      }, 200);
      break;
    }
    case 9: {
      // Scenario 9: Interview Calendar, Scheduler & .ICS Export (Fase 4B)
      switchWorkspaceView("interviewCalendar");
      setTimeout(() => {
        openScheduleInterviewModal("CND-1002");
        setTimeout(() => {
          const notesInput = document.getElementById("intNotes");
          if (notesInput) notesInput.value = "System design and distributed caching round with VP of Engineering.";
          showToast("Demo 9: Click 'Confirm & Download .ICS' to export calendar file and advance status to Code 20!");
        }, 150);
      }, 200);
      break;
    }
    case 10: {
      // Scenario 10: Official Employment Offer Letter & Code 30 Workflow (Fase 4C)
      switchWorkspaceView("resumeLib");
      setTimeout(() => {
        openOfferLetterModal("CND-1007");
        showToast("Demo 10: Formal employment offer generated! Test Print or click 'Issue Formal Offer' to advance to Code 30.");
      }, 200);
      break;
    }
    case 11: {
      // Scenario 11: Smart Heuristic CV Parser & Auto-Fill (Fase 4D)
      populateCompanyAndPositionSelects("addCompanySelect", "addPositionSelect", { allowEmptyCompany: true });
      document.getElementById("addCandidateModal")?.showModal();
      setTimeout(() => {
        const rawBox = document.getElementById("rawCvParseText");
        if (rawBox) {
          rawBox.value = [
            "MAYA INDAH KUSUMA",
            "Email: maya.indah@fintech.co.id | Phone: +62 813-8899-7711",
            "Domicile: Jakarta Selatan | LinkedIn: linkedin.com/in/mayaindah",
            "",
            "PROFESSIONAL SUMMARY:",
            "Results-driven Senior Backend Engineer with 6 years of experience building high-throughput microservices using Go, Docker, Kubernetes, PostgreSQL, and Kafka. Graduated with undergraduate degree in Computer Science.",
            "",
            "CORE SKILLS:",
            "Golang, Docker, Kubernetes, PostgreSQL, Redis, Microservices, CI/CD, AWS",
            "",
            "EXPERIENCE:",
            "Senior Backend Engineer - FinTech Unicorn (2021 - Present)",
            "- Architected real-time transaction processing pipeline processing 5,000 TPS."
          ].join("\n");
          handleRunCvParser();
          showToast("Demo 11: CV automatically parsed! Notice how Name, Email, Phone, Exp, and Education auto-filled.");
        }
      }, 200);
      break;
    }
    case 12: {
      // Scenario 12: Visual Kanban Pipeline Drag & Drop (Fase 5A)
      switchWorkspaceView("resumeLib");
      setTimeout(() => {
        switchResumeViewMode("kanban");
        showToast("Demo 12: Switched to Kanban Board! Drag cards across stages or use card dropdowns.");
      }, 150);
      break;
    }
    case 13: {
      // Scenario 13: Digital E-Signature & Official Offer Acceptance Code 31 (Fase 5B)
      switchWorkspaceView("resumeLib");
      setTimeout(() => {
        openOfferLetterModal("CND-1007");
        setTimeout(() => {
          const signInput = document.getElementById("offerSignatureInput");
          if (signInput) signInput.value = "Gilang Ramadhan";
          showToast("Demo 13: Confirm Start Date and click 'Sign & Accept Offer (Code 31)' to complete E-Sign!");
        }, 150);
      }, 200);
      break;
    }
    case 14: {
      // Scenario 14: Placement Fee & 90-Day Probation Warranty Tracker (Fase 5C)
      switchWorkspaceView("recList");
      setTimeout(() => {
        switchCbTab("warranty");
        showToast("Demo 14: Viewing active placement fees (18%) & 90-day probation warranty expiration tracker.");
      }, 150);
      break;
    }
    case 15: {
      // Scenario 15: Post New Client Job Order to Career Portal (Fase 5D)
      switchWorkspaceView("careerPortal");
      setTimeout(() => {
        const modal = document.getElementById("postJobModal");
        const tEl = document.getElementById("postJobTitle");
        const cEl = document.getElementById("postJobCompany");
        const sMin = document.getElementById("postJobSalaryMin");
        const sMax = document.getElementById("postJobSalaryMax");
        const expEl = document.getElementById("postJobExp");
        const tags = document.getElementById("postJobTags");
        const desc = document.getElementById("postJobDesc");
        if (tEl) tEl.value = "Principal Staff SRE Engineer";
        if (cEl) cEl.value = "alauda";
        if (sMin) sMin.value = "42.000.000";
        if (sMax) sMax.value = "55.000.000";
        if (expEl) expEl.value = "5";
        if (tags) tags.value = "Kubernetes, Terraform, Prometheus, Go";
        if (desc) desc.value = "Lead platform reliability engineering and multi-region Kubernetes cluster automation across APAC enterprise clients.";
        modal?.showModal();
        showToast("Demo 15: Review job requisition details and click 'Publish to Career Portal'!");
      }, 200);
      break;
    }
    case 16: {
      // Scenario 16: Multi-Select Batch Operations Toolbar (Fase 6A)
      switchWorkspaceView("resumeLib");
      switchResumeViewMode("table");
      setTimeout(() => {
        selectedCandidateIds.clear();
        const checks = Array.from(document.querySelectorAll("#resumeTableBody .candidate-row-check")).slice(0, 2);
        checks.forEach(cb => {
          const cid = cb.value || cb.getAttribute("data-id");
          if (cid) {
            cb.checked = true;
            selectedCandidateIds.add(cid);
          }
        });
        updateBatchToolbarUI();
        showToast(`Demo 16: Selected ${selectedCandidateIds.size} candidates! Try Batch Recommend, Batch Tag, or Archive.`);
      }, 200);
      break;
    }
    case 17: {
      // Scenario 17: Candidate WhatsApp & Email Outreach Generator (Fase 6B)
      switchWorkspaceView("resumeLib");
      setTimeout(() => {
        const targetCand = candidates.find(c => c.id === "CND-1001" && !c.isDeleted) || candidates.find(c => !c.isDeleted);
        if (targetCand) {
          openOutreachModal(targetCand.id, "interview_invite");
          showToast(`Demo 17: Outreach draft ready for ${targetCand.name} (WhatsApp / Email).`);
        }
      }, 150);
      break;
    }
    case 18: {
      // Scenario 18: Monthly Talent Inflow & Failed/Consultant Analytics (Fase 6C)
      const rangeSel = document.getElementById("analyticsDateRange");
      if (rangeSel) rangeSel.value = "all";
      switchWorkspaceView("pipelineReport");
      setTimeout(() => {
        renderAdvancedAnalytics();
        document.getElementById("monthlyInflowContainer")?.scrollIntoView({ behavior: "smooth", block: "center" });
        showToast("Demo 18: Viewing Monthly Inflow Chart (DA-02), Failed Stage Reasons (DA-01) & Consultant Placements (DA-04).");
      }, 150);
      break;
    }
  }
}

async function resetAllDemoData() {
  const ok = await showConfirmDialog({
    title: t("confirmResetDbTitle"),
    message: t("confirmResetDbMsg"),
    confirmText: t("btnConfirm"),
    cancelText: t("btnCancel"),
    type: "danger"
  });
  if (ok) {
    localStorage.clear();
    if (typeof CvFileDB !== "undefined" && typeof CvFileDB.clear === "function") {
      CvFileDB.clear().catch(() => {});
    }
    systemSettings = getStoredSystemSettings();
    candidates = getStoredCandidates();
    notifications = getStoredNotifications();
    masterCompanies = getStoredMasterCompanies();
    masterPositions = getStoredMasterPositions();
    masterLanguages = getStoredMasterLanguages();
    masterCountries = getStoredMasterCountries();
    selectedCandidateIds.clear();
    resumeViewMode = "table";
    USERS = getStoredUsers();
    activeUser = USERS[0];
    openJobs = getStoredOpenJobs();
    scheduledInterviews = getStoredInterviews();
    document.getElementById("demoGuideModal")?.close();
    updateBatchToolbarUI();
    applyRolePermissions();
    applyUsageModeUI();
    renderAllViews();
    showToast("All data successfully restored to default demo state.");
  }
}

function renderMasterChipList(listEl, items, deleteFnName) {
  if (!listEl) return;
  listEl.dataset.deleteFn = deleteFnName;
  listEl.innerHTML = items.map((item, i) => `
    <li style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; border-bottom: 1px solid var(--border-table);">
      <span>${escapeHtml(item)}</span>
      <button type="button" class="btn-outlined" data-master-delete="${i}" aria-label="Remove ${escapeHtml(item)}" style="padding: 4px 8px; font-size: 11px;">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </li>
  `).join("");
  if (!listEl.dataset.delegatedBound) {
    listEl.dataset.delegatedBound = "1";
    listEl.addEventListener("click", ev => {
      const btn = ev.target.closest("[data-master-delete]");
      if (!btn) return;
      const idx = parseInt(btn.getAttribute("data-master-delete"), 10);
      const fn = window[listEl.dataset.deleteFn];
      if (typeof fn === "function" && !isNaN(idx)) fn(idx);
    });
  }
}

function renderMasterDataLists() {
  renderMasterChipList(document.getElementById("settingsCompanyList"), masterCompanies, "deleteMasterCompany");
  renderMasterChipList(document.getElementById("settingsPositionList"), masterPositions, "deleteMasterPosition");
  renderMasterChipList(document.getElementById("settingsLanguageList"), masterLanguages, "deleteMasterLanguage");
  renderMasterChipList(document.getElementById("settingsCountryList"), masterCountries, "deleteMasterCountry");
  syncMasterDatalists();

  const statusDictBody = document.getElementById("settingsStatusDictTableBody");
  if (statusDictBody) {
    const entries = Object.values(STATUS_CODES).sort((a, b) => a.code - b.code);
    statusDictBody.innerHTML = entries.map(st => {
      let ruleFlag = "Active Pipeline";
      let flagColor = "var(--brand-primary)";
      if (st.isFailed) {
        ruleFlag = "Terminal Failed";
        flagColor = "var(--danger-dot)";
      } else if (st.code >= 40) {
        ruleFlag = "Locked / Onboarded";
        flagColor = "var(--success-color)";
      } else if (st.code === 31) {
        ruleFlag = "Signed Offer (Auto-close 90)";
        flagColor = "#8b5cf6";
      }
      return `
        <tr>
          <th scope="row"><strong>${st.code}</strong></th>
          <td>${escapeHtml(st.nameEn)}</td>
          <td>${escapeHtml(st.nameId)}</td>
          <td><code>${escapeHtml(st.tab)}</code></td>
          <td><span style="font-size: 11px; font-weight: 600; color: ${flagColor};">${ruleFlag}</span></td>
        </tr>
      `;
    }).join("");
    syncTableResponsiveLabels();
  }
}

function populateCompanyAndPositionSelects(compId, posId, { allowEmptyCompany = false } = {}) {
  const compSelect = document.getElementById(compId);
  const posSelect = document.getElementById(posId);

  if (compSelect) {
    const emptyOpt = allowEmptyCompany
      ? `<option value="">${escapeHtml(t("optCompanyEmpty") || "-- Opsional / Kosongkan --")}</option>`
      : "";
    compSelect.innerHTML = emptyOpt + masterCompanies.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    if (allowEmptyCompany) compSelect.value = "";
  }
  if (posSelect) {
    posSelect.innerHTML = masterPositions.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("");
  }
}

function addMasterDictionaryItem(e, inputId, list, saveFn, label) {
  e.preventDefault();
  const input = document.getElementById(inputId);
  const val = input?.value.trim();
  if (!val) return;
  const exists = list.some(item => String(item).toLowerCase() === val.toLowerCase());
  if (!exists) {
    list.push(val);
    saveFn(list);
    input.value = "";
    renderMasterDataLists();
    renderClientCompaniesView();
    renderCareerPortal();
    showToast(`Added ${label}: ${val}`);
  } else {
    showToast(`${label} "${val}" already exists.`);
  }
}

async function deleteMasterDictionaryItem(list, index, saveFn, label) {
  if (index < 0 || index >= list.length) return;
  const itemVal = list[index];
  const ok = await showConfirmDialog({
    title: t("confirmDeleteMasterTitle"),
    message: t("confirmDeleteMasterMsg").replace("{label}", label).replace("{name}", itemVal),
    confirmText: t("btnDelete"),
    cancelText: t("btnCancel"),
    type: "danger"
  });
  if (ok) {
    list.splice(index, 1);
    saveFn(list);
    renderMasterDataLists();
  }
}

function handleAddMasterCompany(e) {
  addMasterDictionaryItem(e, "newMasterCompanyName", masterCompanies, saveMasterCompanies, "client company");
}

function deleteMasterCompany(index) {
  deleteMasterDictionaryItem(masterCompanies, index, saveMasterCompanies, "client company");
}

function handleAddMasterPosition(e) {
  addMasterDictionaryItem(e, "newMasterPositionName", masterPositions, saveMasterPositions, "position");
}

function deleteMasterPosition(index) {
  deleteMasterDictionaryItem(masterPositions, index, saveMasterPositions, "position");
}

function handleAddMasterLanguage(e) {
  addMasterDictionaryItem(e, "newMasterLanguageName", masterLanguages, saveMasterLanguages, "language");
}

function deleteMasterLanguage(index) {
  deleteMasterDictionaryItem(masterLanguages, index, saveMasterLanguages, "language");
}

function handleAddMasterCountry(e) {
  addMasterDictionaryItem(e, "newMasterCountryName", masterCountries, saveMasterCountries, "country");
}

function deleteMasterCountry(index) {
  deleteMasterDictionaryItem(masterCountries, index, saveMasterCountries, "country");
}

/**
 * 13. DIALOG LIGHT-DISMISS FALLBACK & HELPERS
 */
function updateProfileFullscreenBtnState(isFull) {
  const btn = document.getElementById("btnToggleProfileFullscreen");
  if (!btn) return;
  btn.title = isFull ? t("btnRestore") : t("btnMaximize");
}

function toggleProfileModalFullscreen(force) {
  const modal = document.getElementById("profileModal");
  if (!modal) return;
  const isCurrentlyFull = modal.classList.contains("is-fullscreen");
  const shouldBeFull = typeof force === "boolean" ? force : !isCurrentlyFull;
  modal.classList.toggle("is-fullscreen", shouldBeFull);
  try {
    localStorage.setItem("profile_modal_fullscreen", shouldBeFull ? "true" : "false");
  } catch (e) {}
  updateProfileFullscreenBtnState(shouldBeFull);
}

function setupDialogLightDismiss() {
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener("pointerdown", e => { pressedOutside = outside(e, dialog); });
      dialog.addEventListener("pointerup", e => { if (pressedOutside && outside(e, dialog)) closeDialogSmooth(dialog); });
    }
  }

  document.querySelectorAll("[data-close-modal]").forEach(btn => {
    btn.addEventListener("click", () => {
      const d = btn.closest("dialog");
      if (d) closeDialogSmooth(d);
    });
  });

  // Profile Modal Fullscreen toggle & titlebar dblclick
  const btnFs = document.getElementById("btnToggleProfileFullscreen");
  const profileDialog = document.getElementById("profileModal");
  if (btnFs && profileDialog) {
    btnFs.addEventListener("click", () => {
      toggleProfileModalFullscreen();
    });
  }

  const profileHeader = profileDialog?.querySelector(".modal-header");
  if (profileHeader) {
    profileHeader.addEventListener("dblclick", (e) => {
      if (e.target.closest("button")) return;
      toggleProfileModalFullscreen();
    });
  }

  // Smooth exit on Esc key cancel event
  document.querySelectorAll("dialog").forEach(dialog => {
    dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      closeDialogSmooth(dialog);
    });
  });
}

function renderAllViews() {
  renderColumnSelector();
  renderResumeTable();
  renderSecondaryViews();
}


function showToast(msg) {
  let stack = document.querySelector(".toast-stack");
  if (!stack) {
    stack = document.createElement("div");
    stack.className = "toast-stack";
    stack.setAttribute("role", "status");
    stack.setAttribute("aria-live", "polite");
    document.body.appendChild(stack);
  }
  const item = document.createElement("div");
  item.className = "toast-msg";
  item.textContent = msg;
  stack.appendChild(item);
  setTimeout(() => item.remove(), 2800);
}

/**
 * ====================================================================
 * 14. PHASE 4: ADVANCED ENTERPRISE ATS MODULES
 * ====================================================================
 */

/**
 * 14A. PUBLIC CAREER PORTAL / JOB BOARD (Fase 4A)
 */
function renderCareerPortal() {
  const container = document.getElementById("jobBoardContainer");
  const filterComp = document.getElementById("careerFilterCompany");
  const searchInput = document.getElementById("careerSearchQuery");
  if (!container) return;

  const isClientRole = activeUser.role === "client" && activeUser.clientCompany;

  // Dynamically rebuild company filter preserving current selection
  if (filterComp) {
    const prevVal = filterComp.value || "all";
    const companySet = new Map();
    openJobs.forEach(j => {
      const cName = resolveCanonicalCompanyName(j.company);
      if (cName && !companySet.has(cName.toLowerCase())) {
        companySet.set(cName.toLowerCase(), cName);
      }
    });
    const companies = Array.from(companySet.values()).sort((a, b) => a.localeCompare(b));
    filterComp.innerHTML = `<option value="all">${escapeHtml(t("optAllCompanies"))}</option>` +
      companies.map(comp => `<option value="${escapeHtml(comp)}">${escapeHtml(comp)}</option>`).join("");
    const matchPrev = Array.from(filterComp.options).find(o => o.value.toLowerCase() === prevVal.toLowerCase());
    filterComp.value = matchPrev ? matchPrev.value : "all";
  }

  const selectedComp = isClientRole ? activeUser.clientCompany : (filterComp ? filterComp.value : "all");
  const query = searchInput ? searchInput.value.trim().toLowerCase() : "";

  const filtered = openJobs.filter(job => {
    if (selectedComp !== "all" && job.company.toLowerCase() !== selectedComp.toLowerCase()) return false;
    if (query) {
      const matchText = `${job.title} ${job.company} ${job.location} ${job.type} ${(job.tags || []).join(" ")} ${job.description || ""}`.toLowerCase();
      if (!matchText.includes(query)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; padding: 40px; text-align: center; color: var(--text-muted); background: var(--bg-surface); border: 1px dashed var(--border-base); border-radius: var(--radius-lg);">
        <p style="font-size: 14px; font-weight: 600;">${t("emptyTable")}</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(job => `
    <div class="job-card">
      <div class="job-card-header">
        <div style="min-width: 0; flex: 1;">
          <span class="job-company-badge">${escapeHtml(job.company)}</span>
          <h3 class="job-title" style="margin-top: 6px;">${escapeHtml(job.title)}</h3>
          <p style="font-size: 11.5px; color: var(--text-secondary); margin-top: 3px;">
            ${escapeHtml(job.department || "Engineering")} • ${escapeHtml(job.location)} • ${escapeHtml(job.type || "Full-time")}
          </p>
        </div>
        <span class="job-salary-tag">${escapeHtml(job.salaryRange || "Competitive")}</span>
      </div>

      <p style="font-size: 12.5px; color: var(--text-primary); margin-top: 10px; line-height: 1.45;">
        ${escapeHtml(job.description || "")}
      </p>

      <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px;">
        ${(job.tags || []).map(tag => `<span class="parse-extracted-badge">${escapeHtml(tag)}</span>`).join("")}
      </div>

      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 14px; padding-top: 10px; border-top: 1px solid var(--border-base); font-size: 11.5px; color: var(--text-muted); flex-wrap: wrap; gap: 8px;">
        <span>Posted: ${escapeHtml(job.postedDate || "Recent")} • Exp: ${escapeHtml(job.experienceReq || job.experienceRequired || "3+ yrs")}</span>
        <div style="display: flex; gap: 6px; align-items: center;">
          ${!isClientRole ? `
          <button type="button" class="btn-outlined" data-career-action="edit" data-job-id="${escapeHtml(job.id)}" style="height: 28px; font-size: 11px; padding: 0 10px; display: inline-flex; align-items: center; gap: 4px;" title="Edit Lowongan">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            <span>Edit</span>
          </button>
          <button type="button" class="btn-solid" data-career-action="apply" data-job-id="${escapeHtml(job.id)}" style="height: 28px; font-size: 11.5px; padding: 0 12px;">
            ${t("btnApplyJob")}
          </button>
          ` : `
          <button type="button" class="btn-outlined" data-career-action="candidates" data-company="${escapeHtml(job.company)}" style="height: 28px; font-size: 11.5px; padding: 0 12px;">
            ${t("btnViewClientCandidates")}
          </button>
          `}
        </div>
      </div>
    </div>
  `).join("");
  if (container.dataset.careerBound !== "1") {
    container.dataset.careerBound = "1";
    container.addEventListener("click", ev => {
      const btn = ev.target.closest("[data-career-action]");
      if (!btn) return;
      const action = btn.getAttribute("data-career-action");
      if (action === "edit") openEditJobModal(btn.getAttribute("data-job-id"));
      else if (action === "apply") openApplyJobModal(btn.getAttribute("data-job-id"));
      else if (action === "candidates") jumpToClientCandidates(btn.getAttribute("data-company") || "");
    });
  }
}

function openApplyJobModal(jobId) {
  const job = openJobs.find(j => j.id === jobId) || openJobs[0];
  if (!job) return;

  const modal = document.getElementById("applyJobModal");
  const banner = document.getElementById("applyJobSummaryBanner");
  const idInput = document.getElementById("applyJobId");

  if (idInput) idInput.value = job.id;
  if (banner) {
    banner.innerHTML = `
      <div style="color: var(--text-primary); font-size: 13.5px; font-weight: 700;">Applying for: <strong>${escapeHtml(job.title)}</strong> at <strong>${escapeHtml(job.company)}</strong></div>
      <div style="font-size: 11.5px; color: var(--text-secondary); font-weight: normal; margin-top: 2px;">
        Location: ${escapeHtml(job.location)} | Salary: ${escapeHtml(job.salaryRange)}
      </div>
    `;
  }

  // Reset form inputs
  const form = document.getElementById("formApplyJob");
  if (form) form.reset();
  if (idInput) idInput.value = job.id;
  resetCvUploadUi("apply");

  modal?.showModal();
}

async function handleApplyJobSubmit(e) {
  e.preventDefault();
  const jobId = document.getElementById("applyJobId")?.value;
  const fullName = document.getElementById("applyFullName")?.value.trim();
  const email = document.getElementById("applyEmail")?.value.trim();
  const phone = sanitizePhoneInput(document.getElementById("applyPhone")?.value.trim() || "");
  const yearsRaw = document.getElementById("applyYears")?.value;
  const years = yearsRaw === "" || yearsRaw === undefined ? 0 : parseInt(yearsRaw, 10);
  const education = document.getElementById("applyEducation")?.value || "undergraduate";
  const salaryNum = parseRupiahDigits(document.getElementById("applySalary")?.value);
  const salary = salaryNum > 0 ? `IDR ${formatRupiahDigits(salaryNum)}` : "Negotiable";
  const coverLetter = document.getElementById("applyCoverLetter")?.value.trim();

  if (!isValidPersonName(fullName)) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertInvalidPersonName"), type: "warning", okText: t("btnUnderstood") });
    return;
  }
  if (!isValidEmailAddress(email)) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertInvalidEmail"), type: "warning", okText: t("btnUnderstood") });
    return;
  }
  if (!isValidPhoneNumber(phone)) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertInvalidPhone"), type: "warning", okText: t("btnUnderstood") });
    return;
  }
  if (isNaN(years) || years < 0 || years > 40) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertInvalidExperience"), type: "warning", okText: t("btnUnderstood") });
    return;
  }

  const job = openJobs.find(j => j.id === jobId);
  const candidateId = generateUniqueCandidateId();

  const now = new Date();
  const nowFormatted = formatTimestamp(now);
  const uploadedCv = pendingUploadedCvData && pendingUploadedCvData.mode === "apply" ? pendingUploadedCvData : null;
  const parsedExtra = uploadedCv?.parsed || {};

  let fileKey = uploadedCv?.fileDataUrl ? `cv_${candidateId}_v1_${Date.now()}` : null;
  if (fileKey && uploadedCv.fileDataUrl && typeof CvFileDB !== "undefined") {
    const savedToDb = await CvFileDB.saveFile(fileKey, uploadedCv.fileDataUrl);
    if (!savedToDb) fileKey = null;
  }

  const newCand = {
    id: candidateId,
    name: fullName,
    nationality: parsedExtra.nationality || "Indonesia",
    gender: parsedExtra.gender || "Male",
    birthDate: parsedExtra.birthDate || "1996-01-01",
    education: education,
    language: parsedExtra.language || "Indonesian, English",
    yearsOfService: years,
    email: email,
    phone: phone,
    whatsapp: phone,
    domicile: parsedExtra.domicile || (job ? job.location.split(",")[0] : "Jakarta"),
    salaryExpectation: salary,
    currentSalary: "-",
    availability: "1 month notice",
    recommendedPosition: job ? job.title : (parsedExtra.position || "Candidate"),
    recommendedCompany: job ? job.company : "General",
    skills: Array.isArray(parsedExtra.skills) && parsedExtra.skills.length > 0 ? parsedExtra.skills : undefined,
    summary: parsedExtra.summary || coverLetter || "",
    workHistory: Array.isArray(parsedExtra.workHistory) && parsedExtra.workHistory.length > 0 ? parsedExtra.workHistory : undefined,
    educationHistory: Array.isArray(parsedExtra.educationHistory) && parsedExtra.educationHistory.length > 0 ? parsedExtra.educationHistory : undefined,
    cvVersions: uploadedCv ? [{
      version: `v1 (${uploadedCv.fileName})`,
      fileName: uploadedCv.fileName,
      fileType: uploadedCv.fileType || "application/octet-stream",
      fileSize: uploadedCv.fileSize,
      fileKey: fileKey,
      fileDataUrl: uploadedCv.fileDataUrl,
      uploadedAt: nowFormatted,
      uploadedBy: fullName,
      content: `[Uploaded CV File: ${uploadedCv.fileName}]\n\n${uploadedCv.rawText}`
    }] : undefined,
    ownerName: activeUser.name,
    entryTime: nowFormatted,
    isUnviewed: true,
    recommendations: [
      {
        id: `REC-${Date.now()}`,
        candidateId: candidateId,
        company: job ? job.company : "General",
        position: job ? job.title : "Candidate",
        statusCode: 0,
        statusText: "New",
        timestamp: nowFormatted,
        consultantName: activeUser.name,
        notes: `Application via Public Career Portal for ${job ? job.title : "Position"}. Cover note: ${coverLetter || "N/A"}`,
        isActive: true
      }
    ]
  };

  candidates.unshift(newCand);
  saveCandidates(candidates);
  resetCvUploadUi("apply");

  addAuditLog(
    "CAREER_PORTAL_APPLY",
    `Candidate ${fullName}`,
    `Submitted application for ${job ? job.title : "role"} at ${job ? job.company : "company"} (${candidateId})`
  );

  notifications.unshift({
    id: `NT-${Date.now()}`,
    title: `New Career Portal Application: ${fullName}`,
    message: `${fullName} submitted an application for ${job ? job.title : "Open Role"} at ${job ? job.company : "Client"}.`,
    timestamp: nowFormatted,
    read: false,
    type: "candidate"
  });
  saveNotifications(notifications);

  document.getElementById("applyJobModal")?.close();
  showToast(`Application submitted! ${fullName} added to Resume Lib with Code 0 (New).`);

  switchWorkspaceView("resumeLib");
  renderAllViews();
}

/**
 * 14B. INTERVIEW CALENDAR & .ICS SCHEDULER (Google Calendar Style)
 */
let currentCalendarDate = new Date();
let calendarViewMode = "month";

function switchCalendarViewMode(mode) {
  calendarViewMode = mode;
  const btnMonth = document.getElementById("btnCalViewMonth");
  const btnAgenda = document.getElementById("btnCalViewAgenda");
  const paneMonth = document.getElementById("gcalMonthView");
  const paneAgenda = document.getElementById("gcalAgendaView");

  if (btnMonth) btnMonth.classList.toggle("active", mode === "month");
  if (btnAgenda) btnAgenda.classList.toggle("active", mode === "agenda");
  if (paneMonth) paneMonth.style.display = mode === "month" ? "block" : "none";
  if (paneAgenda) paneAgenda.style.display = mode === "agenda" ? "block" : "none";

  if (mode === "month") {
    renderGoogleCalendarGrid();
  } else {
    renderInterviewAgendaList();
  }
}
window.switchCalendarViewMode = switchCalendarViewMode;

function goToTodayCalendar() {
  currentCalendarDate = new Date();
  renderGoogleCalendarGrid();
}
window.goToTodayCalendar = goToTodayCalendar;

function changeCalendarMonth(delta) {
  currentCalendarDate.setDate(1);
  currentCalendarDate.setMonth(currentCalendarDate.getMonth() + delta);
  renderGoogleCalendarGrid();
}
window.changeCalendarMonth = changeCalendarMonth;

function handleGcalCellClick(dateStr) {
  openScheduleInterviewModal(null, dateStr);
}
window.handleGcalCellClick = handleGcalCellClick;

function renderGoogleCalendarGrid() {
  const container = document.getElementById("gcalGridContainer");
  const titleEl = document.getElementById("gcalCurrentMonthTitle");
  if (!container) return;

  const year = currentCalendarDate.getFullYear();
  const month = currentCalendarDate.getMonth();

  if (titleEl) {
    const monthNamesId = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const monthNamesEn = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const names = currentLang === "id" ? monthNamesId : monthNamesEn;
    titleEl.textContent = `${names[month]} ${year}`;
  }

  const today = new Date();
  const isTodayYearMonth = today.getFullYear() === year && today.getMonth() === month;
  const todayDateNum = today.getDate();

  const weekdaysId = ["MIN", "SEN", "SEL", "RAB", "KAM", "JUM", "SAB"];
  const weekdaysEn = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const weekdays = currentLang === "id" ? weekdaysId : weekdaysEn;

  const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0 is Sunday
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const pad = n => String(n).padStart(2, "0");

  const monthShortsId = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const monthShortsEn = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthShorts = currentLang === "id" ? monthShortsId : monthShortsEn;

  let cellsHtml = "";

  // 1. Weekday headers
  cellsHtml += weekdays.map(dayName => `
    <div class="gcal-weekday">${dayName}</div>
  `).join("");

  // 2. Previous month trailing days
  for (let i = 0; i < firstDayOfWeek; i++) {
    const dayNum = daysInPrevMonth - firstDayOfWeek + 1 + i;
    const prevMonthIdx = month === 0 ? 11 : month - 1;
    const prevYear = month === 0 ? year - 1 : year;
    const dateStr = `${prevYear}-${pad(prevMonthIdx + 1)}-${pad(dayNum)}`;
    const label = (dayNum === 1) ? `${monthShorts[prevMonthIdx]} 1` : `${dayNum}`;

    const dayInterviews = scheduledInterviews.filter(item => (item.dateTime || "").startsWith(dateStr));
    const eventsHtml = dayInterviews.map(item => {
      const timeStr = item.dateTime.includes("T") ? item.dateTime.split("T")[1].substring(0, 5) : "";
      return `
        <div class="gcal-event ${item.status === 'Completed' ? 'completed' : ''}" role="button" tabindex="0" data-int-id="${escapeHtml(item.id)}" title="${escapeHtml(item.candidateName)} - ${escapeHtml(item.position)}">
          <span class="gcal-event-time">${escapeHtml(timeStr)}</span>
          <span class="gcal-event-title">${escapeHtml(item.candidateName)}</span>
        </div>
      `;
    }).join("");

    cellsHtml += `
      <div class="gcal-cell other-month" role="button" tabindex="0" data-gcal-date="${dateStr}">
        <div class="gcal-cell-header">
          <span class="gcal-cell-badge">${label}</span>
        </div>
        <div class="gcal-events">${eventsHtml}</div>
      </div>
    `;
  }

  // 3. Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${pad(month + 1)}-${pad(d)}`;
    const isToday = isTodayYearMonth && d === todayDateNum;
    const label = (d === 1) ? `${monthShorts[month]} 1` : `${d}`;

    const dayInterviews = scheduledInterviews.filter(item => (item.dateTime || "").startsWith(dateStr));
    const eventsHtml = dayInterviews.map(item => {
      const timeStr = item.dateTime.includes("T") ? item.dateTime.split("T")[1].substring(0, 5) : "";
      return `
        <div class="gcal-event ${item.status === 'Completed' ? 'completed' : ''}" role="button" tabindex="0" data-int-id="${escapeHtml(item.id)}" title="${escapeHtml(item.candidateName)} - ${escapeHtml(item.position)} (${escapeHtml(item.company)})">
          <span class="gcal-event-time">${escapeHtml(timeStr)}</span>
          <span class="gcal-event-title">${escapeHtml(item.candidateName)}</span>
        </div>
      `;
    }).join("");

    cellsHtml += `
      <div class="gcal-cell" role="button" tabindex="0" data-gcal-date="${dateStr}">
        <div class="gcal-cell-header">
          <span class="gcal-cell-badge ${isToday ? 'today' : ''}">${label}</span>
        </div>
        <div class="gcal-events">${eventsHtml}</div>
      </div>
    `;
  }

  // 4. Next month leading days (fill to complete last week)
  const totalRendered = firstDayOfWeek + daysInMonth;
  const rem = (7 - (totalRendered % 7)) % 7;
  for (let d = 1; d <= rem; d++) {
    const nextMonthIdx = month === 11 ? 0 : month + 1;
    const nextYear = month === 11 ? year + 1 : year;
    const dateStr = `${nextYear}-${pad(nextMonthIdx + 1)}-${pad(d)}`;
    const label = (d === 1) ? `${monthShorts[nextMonthIdx]} 1` : `${d}`;

    const dayInterviews = scheduledInterviews.filter(item => (item.dateTime || "").startsWith(dateStr));
    const eventsHtml = dayInterviews.map(item => {
      const timeStr = item.dateTime.includes("T") ? item.dateTime.split("T")[1].substring(0, 5) : "";
      return `
        <div class="gcal-event ${item.status === 'Completed' ? 'completed' : ''}" role="button" tabindex="0" data-int-id="${escapeHtml(item.id)}" title="${escapeHtml(item.candidateName)} - ${escapeHtml(item.position)}">
          <span class="gcal-event-time">${escapeHtml(timeStr)}</span>
          <span class="gcal-event-title">${escapeHtml(item.candidateName)}</span>
        </div>
      `;
    }).join("");

    cellsHtml += `
      <div class="gcal-cell other-month" role="button" tabindex="0" data-gcal-date="${dateStr}">
        <div class="gcal-cell-header">
          <span class="gcal-cell-badge">${label}</span>
        </div>
        <div class="gcal-events">${eventsHtml}</div>
      </div>
    `;
  }

  container.innerHTML = `<div class="gcal-grid">${cellsHtml}</div>`;
  if (container.dataset.gcalBound !== "1") {
    container.dataset.gcalBound = "1";
    const handleActivate = (target) => {
      const evEl = target.closest("[data-int-id]");
      if (evEl) {
        openInterviewDetailsModal(evEl.getAttribute("data-int-id"));
        return;
      }
      const cellEl = target.closest("[data-gcal-date]");
      if (cellEl) {
        handleGcalCellClick(cellEl.getAttribute("data-gcal-date"));
      }
    };
    container.addEventListener("click", ev => handleActivate(ev.target));
    container.addEventListener("keydown", ev => {
      if (ev.key === "Enter" || ev.key === " ") {
        if (ev.target.closest("[data-int-id], [data-gcal-date]")) {
          ev.preventDefault();
          handleActivate(ev.target);
        }
      }
    });
  }
}

function renderInterviewAgendaList() {
  const container = document.getElementById("interviewAgendaContainer");
  if (!container) return;

  if (scheduledInterviews.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; padding: 40px; text-align: center; color: var(--text-muted); background: var(--bg-surface); border: 1px dashed var(--border-base); border-radius: 6px;">
        <p style="font-size: 14px; font-weight: 500;">Belum ada jadwal wawancara.</p>
        <p style="font-size: 12px; margin-top: 4px;">Klik "+ Jadwalkan Wawancara" untuk mengatur sesi wawancara kandidat.</p>
      </div>
    `;
    return;
  }

  const sorted = [...scheduledInterviews].sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime));

  container.innerHTML = sorted.map(item => {
    const d = new Date(item.dateTime);
    const dateStr = !isNaN(d) ? d.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : item.dateTime;
    const timeStr = !isNaN(d) ? d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB" : "";
    const isCompleted = item.status === "Completed";

    return `
      <div class="interview-card" style="${isCompleted ? 'opacity: 0.75; border-left: 3px solid var(--border-base);' : ''}">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
          <span class="interview-time-pill">${dateStr} • ${timeStr}</span>
          <span class="status-count-badge" style="font-size: 10.5px; ${isCompleted ? 'background: var(--bg-subtle); color: var(--text-muted);' : ''}">
            ${escapeHtml(item.status || "Scheduled")}
          </span>
        </div>

        <div style="margin-top: 10px;">
          <h4 style="font-size: 14px; font-weight: 700; color: var(--text-primary);">
            <button type="button" class="candidate-link" data-agenda-action="profile" data-cid="${escapeHtml(item.candidateId)}" style="color: var(--text-primary); font-weight: 700; text-decoration: underline;">
              ${escapeHtml(item.candidateName)}
            </button>
          </h4>
          <p style="font-size: 12px; color: var(--text-secondary); margin-top: 2px;">
            ${escapeHtml(item.round || "Round 1")} • <strong>${escapeHtml(item.position)}</strong> at <strong>${escapeHtml(item.company)}</strong>
          </p>
          <p style="font-size: 11px; color: var(--text-muted); margin-top: 4px;">
            Interviewers: ${escapeHtml(item.interviewers || "-")}
          </p>
          ${item.notes ? `<p style="font-size: 11.5px; background: var(--bg-subtle); padding: 6px 8px; border-radius: 3px; margin-top: 6px;">${escapeHtml(item.notes)}</p>` : ""}
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--border-base); gap: 6px; flex-wrap: wrap;">
          <button type="button" class="btn-outlined" data-agenda-action="ics" data-int-id="${escapeHtml(item.id)}" style="height: 24px; font-size: 11px; padding: 0 8px;">
            Export .ICS
          </button>
          <div style="display: flex; gap: 6px;">
            ${isValidHttpUrl(item.meetingLink) ? `
              <a href="${escapeHtml(item.meetingLink)}" target="_blank" rel="noopener noreferrer" class="interview-join-btn">
                Join ${escapeHtml(item.platform || "Meet")}
              </a>
            ` : ""}
            ${!isCompleted ? `
              <button type="button" class="btn-solid" data-agenda-action="complete" data-int-id="${escapeHtml(item.id)}" style="height: 24px; font-size: 11px; padding: 0 8px;">
                Complete Round
              </button>
            ` : `
              <button type="button" class="btn-outlined" data-agenda-action="offer" data-cid="${escapeHtml(item.candidateId)}" style="height: 24px; font-size: 11px; padding: 0 8px;">
                Generate Offer
              </button>
            `}
          </div>
        </div>
      </div>
    `;
  }).join("");
  if (!container.dataset.delegatedBound) {
    container.dataset.delegatedBound = "1";
    container.addEventListener("click", ev => {
      const btn = ev.target.closest("[data-agenda-action]");
      if (!btn) return;
      const act = btn.getAttribute("data-agenda-action");
      if (act === "profile") openCandidateProfileModal(btn.getAttribute("data-cid"));
      else if (act === "ics") downloadIcsCalendar(btn.getAttribute("data-int-id"));
      else if (act === "complete") markInterviewComplete(btn.getAttribute("data-int-id"));
      else if (act === "offer") openOfferLetterModal(btn.getAttribute("data-cid"));
    });
  }
}

function renderInterviewCalendar() {
  renderGoogleCalendarGrid();
  renderInterviewAgendaList();
}

function openInterviewDetailsModal(interviewId) {
  const dialog = document.getElementById("interviewDetailsModal");
  const body = document.getElementById("interviewDetailsModalBody");
  if (!dialog || !body) return;

  const item = scheduledInterviews.find(i => i.id === interviewId);
  if (!item) return;

  const isId = currentLang === "id";
  const locale = isId ? "id-ID" : "en-US";
  const d = new Date(item.dateTime);
  const dateStr = !isNaN(d) ? d.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : item.dateTime;
  const timeStr = !isNaN(d) ? d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) : "";
  const isCompleted = item.status === "Completed";

  body.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px;">
      <div>
        <h3 style="font-size: 16px; font-weight: 700; color: var(--text-primary); margin: 0;">${escapeHtml(item.candidateName)}</h3>
        <p style="font-size: 12px; color: var(--text-secondary); margin-top: 2px;">
          ${escapeHtml(item.round || (isId ? "Wawancara" : "Interview"))} • <strong>${escapeHtml(item.position)}</strong>
        </p>
      </div>
      <span class="status-count-badge ${isCompleted ? 'status-count-badge--muted' : 'status-count-badge--active'}">
        ${escapeHtml(item.status || "Scheduled")}
      </span>
    </div>

    <div style="display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; background: var(--bg-surface); border: 1px solid var(--border-base); border-radius: 8px; padding: 12px 14px; margin-bottom: 16px;">
      <div style="display: flex; align-items: center; gap: 8px;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="2" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="9" y1="6" x2="9.01" y2="6"/><line x1="15" y1="6" x2="15.01" y2="6"/><line x1="9" y1="10" x2="9.01" y2="10"/><line x1="15" y1="10" x2="15.01" y2="10"/><line x1="9" y1="14" x2="9.01" y2="14"/><line x1="15" y1="14" x2="15.01" y2="14"/></svg>
        <span>${isId ? "Perusahaan" : "Company"}: <strong>${escapeHtml(item.company)}</strong></span>
      </div>
      <div style="display: flex; align-items: center; gap: 8px;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        <span>${isId ? "Waktu" : "Time"}: <strong>${dateStr}${timeStr ? ` • ${timeStr}` : ""}</strong></span>
      </div>
      <div style="display: flex; align-items: center; gap: 8px;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="2" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        <span>${isId ? "Pewawancara" : "Interviewers"}: ${escapeHtml(item.interviewers || "-")}</span>
      </div>
      <div style="display: flex; align-items: center; gap: 8px;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="2" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
        <span>Platform: ${escapeHtml(item.platform || "Google Meet")}</span>
      </div>
      ${item.notes ? `
        <div style="display: flex; align-items: flex-start; gap: 8px; margin-top: 4px; padding-top: 8px; border-top: 1px dashed var(--border-base);">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="2" style="flex-shrink:0; margin-top:2px;" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
          <span style="color: var(--text-secondary);">${escapeHtml(item.notes)}</span>
        </div>
      ` : ""}
    </div>

    <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;">
      <div style="display: flex; gap: 8px;">
        <button type="button" class="btn-outlined" data-details-action="ics" data-int-id="${escapeHtml(item.id)}" style="height: 32px; font-size: 12px;">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          <span>${isId ? "Unduh .ICS" : "Export .ICS"}</span>
        </button>
        <button type="button" class="btn-outlined" data-details-action="profile" data-cid="${escapeHtml(item.candidateId)}" style="height: 32px; font-size: 12px;">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          <span>${isId ? "Profil Kandidat" : "Candidate Profile"}</span>
        </button>
      </div>
      <div style="display: flex; gap: 8px;">
        ${isValidHttpUrl(item.meetingLink) ? `
          <a href="${escapeHtml(item.meetingLink)}" target="_blank" rel="noopener noreferrer" class="interview-join-btn" style="height: 32px; display: inline-flex; align-items: center; padding: 0 12px; font-size: 12px; text-decoration: none;">
            ${isId ? "Gabung" : "Join"} ${escapeHtml(item.platform || "Meet")}
          </a>
        ` : ""}
        ${!isCompleted ? `
          <button type="button" class="btn-solid" data-details-action="complete" data-int-id="${escapeHtml(item.id)}" style="height: 32px; font-size: 12px;">
            ${isId ? "Selesaikan Wawancara" : "Complete Round"}
          </button>
        ` : `
          <button type="button" class="btn-outlined" data-details-action="offer" data-cid="${escapeHtml(item.candidateId)}" style="height: 32px; font-size: 12px;">
            ${isId ? "Buat Penawaran" : "Generate Offer"}
          </button>
        `}
      </div>
    </div>
  `;
  if (!body.dataset.delegatedBound) {
    body.dataset.delegatedBound = "1";
    body.addEventListener("click", ev => {
      const btn = ev.target.closest("[data-details-action]");
      if (!btn) return;
      const act = btn.getAttribute("data-details-action");
      if (act === "ics") downloadIcsCalendar(btn.getAttribute("data-int-id"));
      else if (act === "profile") { dialog.close(); openCandidateProfileModal(btn.getAttribute("data-cid")); }
      else if (act === "complete") { dialog.close(); markInterviewComplete(btn.getAttribute("data-int-id")); }
      else if (act === "offer") { dialog.close(); openOfferLetterModal(btn.getAttribute("data-cid")); }
    });
  }

  dialog.showModal();
}
window.openInterviewDetailsModal = openInterviewDetailsModal;

function syncScheduleInterviewTargetFields(targetCand) {
  const compInput = document.getElementById("intCompany");
  const posInput = document.getElementById("intPosition");
  if (!compInput || !posInput) return;

  const recComp = (targetCand?.recommendedCompany || "").trim();
  const recPos = (targetCand?.recommendedPosition || "").trim();

  if (recComp) {
    compInput.value = recComp;
    compInput.readOnly = true;
  } else {
    compInput.value = "";
    compInput.readOnly = false;
    compInput.placeholder = "e.g. alauda";
  }

  if (recPos) {
    posInput.value = recPos;
    posInput.readOnly = true;
  } else {
    posInput.value = "";
    posInput.readOnly = false;
    posInput.placeholder = "e.g. Senior Engineer";
  }
}

function openScheduleInterviewModal(candidateId = null, defaultDateStr = null) {
  const dialog = document.getElementById("scheduleInterviewModal");
  const candSelect = document.getElementById("intCandidateSelect");
  const dtInput = document.getElementById("intDateTime");
  const meetInput = document.getElementById("intMeetingLink");
  if (!dialog || !candSelect) return;

  const activeList = candidates.filter(c => !c.isDeleted);
  candSelect.innerHTML = activeList.map(c => `
    <option value="${c.id}" ${candidateId && c.id === candidateId ? "selected" : ""}>
      ${escapeHtml(c.name)} (${c.id}) — ${escapeHtml(c.recommendedCompany || "Open / Unassigned")}
    </option>
  `).join("");

  const selectedId = candidateId || candSelect.value;
  candSelect.value = selectedId;

  const targetCand = activeList.find(c => c.id === selectedId) || activeList[0];
  if (targetCand) {
    syncScheduleInterviewTargetFields(targetCand);
  }

  // Set default interview time
  if (dtInput) {
    if (defaultDateStr) {
      dtInput.value = `${defaultDateStr}T10:00`;
    } else {
      const tmrw = new Date();
      tmrw.setDate(tmrw.getDate() + 1);
      tmrw.setHours(14, 0, 0, 0);
      const pad = n => String(n).padStart(2, "0");
      dtInput.value = `${tmrw.getFullYear()}-${pad(tmrw.getMonth() + 1)}-${pad(tmrw.getDate())}T${pad(tmrw.getHours())}:${pad(tmrw.getMinutes())}`;
    }
  }

  const intvInput = document.getElementById("intInterviewers");
  if (intvInput && !intvInput.value.trim()) {
    intvInput.value = `${activeUser.name}, Hiring Manager`;
  }

  if (meetInput && (!meetInput.value || /tt-meet-rec|nk-meet-rec/i.test(meetInput.value))) {
    meetInput.value = `https://meet.google.com/nk-${Math.random().toString(36).substring(2, 6)}-${Math.random().toString(36).substring(2, 5)}`;
  }

  syncInterviewPlatformFields();
  dialog.showModal();
}

function handleIntCandidateChange(e) {
  const candId = e.target.value;
  const targetCand = candidates.find(c => c.id === candId);
  if (!targetCand) return;
  syncScheduleInterviewTargetFields(targetCand);
}

function handleScheduleInterviewSubmit(e) {
  e.preventDefault();
  const candSelect = document.getElementById("intCandidateSelect");
  const candId = candSelect?.value;
  const targetCand = candidates.find(c => c.id === candId);
  if (!targetCand) return;

  const company = (document.getElementById("intCompany")?.value.trim() || targetCand.recommendedCompany || "").trim();
  const position = (document.getElementById("intPosition")?.value.trim() || targetCand.recommendedPosition || "").trim();
  if (!company || !position) {
    showAlertDialog({
      title: t("alertNotification"),
      message: t("alertFillJobRequired"),
      type: "warning"
    });
    return;
  }

  // Guard: Prevent scheduling new interview on an active placement (Code 40/41) for the same company
  if (!Array.isArray(targetCand.recommendations)) targetCand.recommendations = [];
  let targetRec = targetCand.recommendations.find(r => (r.company || "").toLowerCase() === company.toLowerCase());
  if (targetRec && (targetRec.statusCode === 40 || targetRec.statusCode === 41)) {
    showAlertDialog({
      title: t("alertRuleRejected"),
      message: t("alertInterviewEntryBlocked").replace("{code}", targetRec.statusCode),
      type: "warning"
    });
    return;
  }

  const round = document.getElementById("intRound")?.value || "Round 1 - Technical Interview";
  const dateTime = document.getElementById("intDateTime")?.value;
  const platform = document.getElementById("intPlatform")?.value || "Google Meet";
  const interviewers = document.getElementById("intInterviewers")?.value.trim() || activeUser.name;
  const meetingLink = document.getElementById("intMeetingLink")?.value.trim() || "";
  const notes = document.getElementById("intNotes")?.value.trim() || "";

  if (!dateTime) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertInvalidDate"), type: "warning" });
    return;
  }
  if (platform !== "Onsite Office" && meetingLink && !isValidHttpUrl(meetingLink)) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertInvalidMeetingUrl"), type: "warning" });
    return;
  }
  const finalMeetingLink = platform === "Onsite Office"
    ? ""
    : (meetingLink || "https://meet.google.com/nk-meet");

  const newIntId = `INT-${Math.floor(1000 + Math.random() * 9000)}`;
  const interviewRecord = {
    id: newIntId,
    candidateId: targetCand.id,
    candidateName: targetCand.name,
    company: company,
    position: position,
    round: round,
    dateTime: dateTime,
    platform: platform,
    interviewers: interviewers,
    meetingLink: finalMeetingLink,
    notes: notes,
    status: "Scheduled"
  };

  scheduledInterviews.unshift(interviewRecord);
  saveInterviews(scheduledInterviews);

  // Advance candidate status to 20 (Interview Scheduled) without downgrading higher active stages (21, 22, 30, 31)
  const nowFormatted = formatTimestamp(new Date());
  if (targetRec) {
    if (targetRec.statusCode < 20 || STATUS_CODES[targetRec.statusCode]?.isFailed) {
      targetRec.statusCode = 20;
      targetRec.isActive = true;
    }
    targetRec.timestamp = nowFormatted;
    targetRec.notes = `${round} scheduled for ${dateTime}.${finalMeetingLink ? ` Meeting: ${finalMeetingLink}` : ` Platform: ${platform}`}`;
  } else {
    targetCand.recommendedCompany = company;
    targetCand.recommendedPosition = position;
    targetCand.recommendations.unshift({
      id: `REC-${Date.now()}`,
      candidateId: targetCand.id,
      company: company,
      position: position,
      statusCode: 20,
      timestamp: nowFormatted,
      consultantName: activeUser.name,
      notes: `${round} scheduled for ${dateTime}.`,
      isActive: true
    });
  }
  saveCandidates(candidates);

  addAuditLog(
    "INTERVIEW_SCHEDULED",
    `Candidate ${targetCand.name}`,
    `Scheduled ${round} at ${company} for ${dateTime} (${newIntId})`
  );

  notifications.unshift({
    id: `NT-${Date.now()}`,
    title: `Interview Scheduled: ${targetCand.name}`,
    message: `${round} with ${targetCand.name} for ${company} scheduled at ${dateTime}.`,
    timestamp: nowFormatted,
    read: false,
    type: "interview"
  });
  saveNotifications(notifications);

  document.getElementById("scheduleInterviewModal")?.close();
  showToast(`Interview scheduled! Exporting .ICS calendar file...`);

  // Download .ICS calendar event file
  downloadIcsCalendar(newIntId);

  renderAllViews();
}

function markInterviewComplete(interviewId) {
  const item = scheduledInterviews.find(i => i.id === interviewId);
  if (!item) return;

  item.status = "Completed";
  saveInterviews(scheduledInterviews);

  // Advance candidate status to 21 (Interview Passed) without downgrading higher active stages (22, 30, 31, 40, 41)
  const cand = candidates.find(c => c.id === item.candidateId);
  if (cand) {
    const rec = cand.recommendations?.find(r => String(r.company || "").toLowerCase() === String(item.company || "").toLowerCase()) || cand.recommendations?.[0];
    if (rec) {
      if (rec.statusCode < 21 || STATUS_CODES[rec.statusCode]?.isFailed) {
        rec.statusCode = 21;
        rec.isActive = true;
      }
      rec.timestamp = formatTimestamp(new Date());
      rec.notes = `${item.round} marked as Passed/Completed. Candidate ready for next stage or Offer proposal.`;
      saveCandidates(candidates);
    }
  }

  addAuditLog("INTERVIEW_COMPLETED", `Candidate ${item.candidateName}`, `Marked ${item.round} at ${item.company} as Completed`);
  showToast(`Round marked as Completed! Candidate advanced to Code 21 (Interview Passed).`);
  renderInterviewCalendar();
  renderResumeTable();
}

function escapeIcsText(val) {
  return String(val ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function downloadIcsCalendar(interviewId) {
  const item = scheduledInterviews.find(i => i.id === interviewId);
  if (!item) return;

  const dt = new Date(item.dateTime);
  const startDt = !isNaN(dt) ? dt : new Date();
  const endDt = new Date(startDt.getTime() + 60 * 60 * 1000); // 1 hour duration

  const formatIcsTime = d => {
    return d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  };

  const summaryText = `Interview: ${item.candidateName} - ${item.position} (${item.company})`;
  const descRaw = [
    `Candidate: ${item.candidateName}`,
    `Position: ${item.position}`,
    `Company: ${item.company}`,
    `Round: ${item.round}`,
    `Interviewers: ${item.interviewers || "-"}`,
    `Meeting Link: ${item.meetingLink || item.platform || "-"}`,
    `Notes: ${item.notes || "-"}`
  ].join("\n");

  const icsLines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NextKerja ATS//Interview Scheduler//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:nk-int-${item.id}-${Date.now()}@nextkerja.local`,
    `DTSTAMP:${formatIcsTime(new Date())}`,
    `DTSTART:${formatIcsTime(startDt)}`,
    `DTEND:${formatIcsTime(endDt)}`,
    `SUMMARY:${escapeIcsText(summaryText)}`,
    `DESCRIPTION:${escapeIcsText(descRaw)}`,
    `LOCATION:${escapeIcsText(item.meetingLink || item.platform || "TBD")}`,
    "STATUS:CONFIRMED",
    "SEQUENCE:0",
    "END:VEVENT",
    "END:VCALENDAR"
  ];

  const blob = new Blob([icsLines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  triggerBlobDownload(blob, `Interview_${item.candidateName.replace(/\s+/g, "_")}_${item.id}.ics`);
}

/**
 * 14C. OFFICIAL OFFER LETTER GENERATOR (Fase 4C)
 */
function getActiveRecommendationForOffer(c) {
  const recs = Array.isArray(c?.recommendations) ? c.recommendations : [];
  return recs.find(r => r.statusCode === 31) ||
    recs.find(r => r.statusCode === 30) ||
    recs.find(r => r.isActive !== false && !STATUS_CODES[r.statusCode]?.isFailed) ||
    recs[0] ||
    null;
}

function openOfferLetterModal(candidateId) {
  const c = candidates.find(item => item.id === candidateId);
  if (!c) return;

  const modal = document.getElementById("offerLetterModal");
  const paper = document.getElementById("offerLetterPaper");
  const sendBtn = document.getElementById("btnSendOfferCandidate");
  const acceptBtn = document.getElementById("btnAcceptOfferEsign");
  const startInput = document.getElementById("offerStartDateInput");
  const sigInput = document.getElementById("offerSignatureInput");
  if (!modal || !paper) return;

  if (sendBtn) sendBtn.setAttribute("data-candidate-id", c.id);
  if (acceptBtn) acceptBtn.setAttribute("data-candidate-id", c.id);

  const activeRec = getActiveRecommendationForOffer(c);
  const rec = activeRec || { company: c.recommendedCompany || "alauda", position: c.recommendedPosition || "Software Engineer" };
  const recSignature = activeRec?.digitalSignature || (activeRec ? "" : c.digitalSignature || "");
  const recStartDate = activeRec?.startDate || c.startDate;

  const fallbackIso = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const defaultStartIso = isValidIsoDateString(recStartDate) ? recStartDate.trim() : fallbackIso;
  if (startInput) startInput.value = defaultStartIso;
  if (sigInput) sigInput.value = recSignature;

  const companyName = rec.company || "Client Enterprise Partner";
  const positionName = rec.position || "Senior Professional";
  const salaryExp = c.salaryExpectation || "IDR 25,000,000 / month";
  const todayStr = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  const startDateStr = new Date(`${defaultStartIso}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

  paper.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid var(--border-base); padding-bottom: 14px; margin-bottom: 16px;">
      <div>
        <h2 style="font-size: 20px; font-weight: 800; color: var(--text-primary); text-transform: uppercase; letter-spacing: 0.5px;">${escapeHtml(companyName)}</h2>
        <p style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">In Partnership with NextKerja Executive Talent Search</p>
        <p style="font-size: 11px; color: var(--text-muted);">Equity Tower Level 22, SCBD, Senayan, Jakarta Selatan</p>
      </div>
      <div style="text-align: right; font-size: 11.5px; color: var(--text-secondary);">
        <div><strong>Ref:</strong> NK-OFFER/${new Date().getFullYear()}/${escapeHtml(c.id)}</div>
        <div style="margin-top: 3px;"><strong>Date:</strong> ${todayStr}</div>
        <div style="margin-top: 3px;"><span class="status-count-badge" style="background: ${recSignature ? 'var(--success-color)' : 'var(--brand-primary)'}; color: ${recSignature ? '#ffffff' : '#161922'}; font-weight: 800;">${recSignature ? 'SIGNED & ACCEPTED' : 'OFFICIAL OFFER'}</span></div>
      </div>
    </div>

    <div style="margin-bottom: 16px; font-size: 12.5px; line-height: 1.5;">
      <div><strong>To:</strong> ${escapeHtml(c.name)}</div>
      <div><strong>Email:</strong> ${escapeHtml(c.email || "-")} | <strong>Phone:</strong> ${escapeHtml(c.phone || "-")}</div>
      <div><strong>Address / Domicile:</strong> ${escapeHtml(c.domicile || "Indonesia")}</div>
    </div>

    <div style="font-size: 13px; line-height: 1.6; margin-bottom: 16px;">
      <p style="margin-bottom: 10px;">
        Dear <strong>${escapeHtml(c.name)}</strong>,
      </p>
      <p style="margin-bottom: 10px;">
        On behalf of <strong>${escapeHtml(companyName)}</strong>, we are delighted to formally offer you the position of <strong>${escapeHtml(positionName)}</strong>. Following your comprehensive interview performance and professional qualifications, our leadership team is confident in your ability to make significant contributions to our organization.
      </p>
    </div>

    <div style="margin-bottom: 16px;">
      <h4 style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: var(--text-secondary); margin-bottom: 8px;">Key Employment Terms & Remuneration</h4>
      <table class="offer-comp-table">
        <tbody>
          <tr>
            <td style="width: 32%; font-weight: 600;">Position Title</td>
            <td>${escapeHtml(positionName)}</td>
          </tr>
          <tr>
            <td style="font-weight: 600;">Employing Entity</td>
            <td>${escapeHtml(companyName)}</td>
          </tr>
          <tr>
            <td style="font-weight: 600;">Target Commencement Date</td>
            <td><strong>${startDateStr}</strong></td>
          </tr>
          <tr>
            <td style="font-weight: 600;">Working Arrangement</td>
            <td>Full-time, Hybrid (3 days onsite, 2 days remote)</td>
          </tr>
          <tr>
            <td style="font-weight: 600;">Base Remuneration (Monthly)</td>
            <td style="font-size: 14px; font-weight: 700; color: var(--success-color);">${escapeHtml(salaryExp)} (gross, subject to PPh 21)</td>
          </tr>
          <tr>
            <td style="font-weight: 600;">Performance Bonus</td>
            <td>Annual Performance Bonus target of 1.5 - 3.0 months base salary, evaluated annually</td>
          </tr>
          <tr>
            <td style="font-weight: 600;">Health & Social Security</td>
            <td>BPJS Ketenagakerjaan (JKK, JKM, JHT, JP), BPJS Kesehatan + Private Inpatient & Outpatient Coverage</td>
          </tr>
          <tr>
            <td style="font-weight: 600;">Annual Leave</td>
            <td>15 business days paid annual leave + public holidays</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div style="font-size: 12px; color: var(--text-secondary); line-height: 1.5; margin-bottom: 24px;">
      <p>
        This offer is contingent upon successful verification of your educational credentials and reference checks. Please confirm your acceptance by signing this letter and returning it within <strong>7 business days</strong>.
      </p>
    </div>

    <div class="offer-sig-grid">
      <div>
        <p style="font-size: 11px; color: var(--text-muted); margin-bottom: 40px;">Sincerely,<br><strong>Authorized Signatory</strong><br>${escapeHtml(companyName)}</p>
        <div style="border-top: 1px solid var(--border-strong); width: 200px; font-size: 11px; padding-top: 4px;">
          HR Director / Hiring Manager
        </div>
      </div>
      <div>
        <p style="font-size: 11px; color: var(--text-muted); margin-bottom: ${recSignature ? '12px' : '40px'};">Accepted and Agreed:<br><strong>Candidate Acceptance</strong></p>
        ${recSignature ? `<div class="esign-script" style="margin-bottom: 6px;">/s/ ${escapeHtml(recSignature)}</div><div style="font-size: 10px; color: var(--success-color); margin-bottom: 6px;">Digitally Signed • Start Date: ${escapeHtml(defaultStartIso)}</div>` : ""}
        <div style="border-top: 1px solid var(--border-strong); width: 200px; font-size: 11px; padding-top: 4px;">
          ${escapeHtml(c.name)}<br>
          <span style="font-size: 10px; color: var(--text-muted);">Signature & Date</span>
        </div>
      </div>
    </div>
  `;

  if (!modal.open) {
    modal.showModal();
  }
}

function handleSendOfferClick() {
  const sendBtn = document.getElementById("btnSendOfferCandidate");
  const candId = sendBtn?.getAttribute("data-candidate-id");
  if (!candId) return;

  const c = candidates.find(item => item.id === candId);
  if (!c) return;

  if (!Array.isArray(c.recommendations)) c.recommendations = [];
  const rec = getActiveRecommendationForOffer(c);
  const nowFormatted = formatTimestamp(new Date());

  if (rec) {
    rec.statusCode = 30; // Offer Proposed
    rec.isActive = true;
    rec.timestamp = nowFormatted;
    rec.notes = `Official Employment Offer Letter generated and dispatched to candidate (Code 30 - Offer Proposed).`;
  } else {
    c.recommendations.push({
      id: `REC-${Date.now()}`,
      candidateId: c.id,
      company: c.recommendedCompany || "alauda",
      position: c.recommendedPosition || "Software Engineer",
      statusCode: 30,
      timestamp: nowFormatted,
      consultantName: activeUser.name,
      notes: `Official Employment Offer Letter generated and dispatched (Code 30).`,
      isActive: true
    });
  }

  saveCandidates(candidates);

  addAuditLog(
    "OFFER_ISSUED",
    `Candidate ${c.name}`,
    `Issued formal offer letter (Code 30 - Offer Proposed) for ${rec ? rec.position : "Role"} at ${rec ? rec.company : "Company"}`
  );

  notifications.unshift({
    id: `NT-${Date.now()}`,
    title: `Offer Proposed: ${c.name}`,
    message: `Official employment offer letter dispatched to ${c.name} (Code 30 - Offer Proposed).`,
    timestamp: nowFormatted,
    read: false,
    type: "candidate"
  });
  saveNotifications(notifications);

  document.getElementById("offerLetterModal")?.close();
  showToast(`Offer letter issued! ${c.name} advanced to Code 30 (Offer Proposed).`);

  renderAllViews();
}


/**
 * ====================================================================
 * 15. FASE 5 (P4): KANBAN PIPELINE, WARRANTY TRACKER, E-SIGN, SOFT-DELETE & BACKUP
 * ====================================================================
 */

/**
 * 15A. SHARED STAGE TRANSITION ENGINE (DK-04, Kanban & Warranty)
 */
async function transitionCandidateStage(candidateId, newCode, targetRecId = null) {
  const c = candidates.find(item => item.id === candidateId);
  if (!c) return false;

  // Check Blacklist permission: only Manager/SuperAdmin can set 91
  if (newCode === 91 && activeUser.role !== "manager" && activeUser.role !== "superadmin") {
    await showAlertDialog({
      title: t("alertAccessDenied"),
      message: "Permission denied: Only Team Managers or Super Admins can set status to 91 (Blacklist).",
      type: "danger"
    });
    return false;
  }

  // Check mandatory reason for failure codes (19, 29, 39, 49, 90, 91)
  const failedCodes = [19, 29, 39, 49, 90, 91];
  let reasonInput = "";
  if (failedCodes.includes(newCode)) {
    const res = await showInputDialog({
      title: t("dialogStageReasonTitle"),
      message: t("dialogStageReasonMsg").replace("{code}", newCode).replace("{status}", getStatusName(newCode)),
      fields: [
        {
          name: "reason",
          type: "textarea",
          rows: 3,
          placeholder: t("fldReason"),
          required: true,
          requiredMessage: t("alertReasonRequired")
        }
      ],
      confirmText: t("btnConfirm"),
      cancelText: t("btnCancel"),
      type: "danger"
    });
    if (!res || !res.reason) {
      return false;
    }
    reasonInput = res.reason;
  }

  // Mandatory start date when advancing to Offer Accepted (Code 31) per PRD
  let startDateVal = isValidIsoDateString(c.startDate) ? c.startDate.trim() : "";
  if (newCode === 31 && !startDateVal) {
    const defaultDt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const resDate = await showInputDialog({
      title: t("dialogStartDateTitle"),
      message: t("dialogStartDateMsg"),
      fields: [
        {
          name: "startDate",
          type: "date",
          value: defaultDt,
          required: true,
          requiredMessage: t("alertInvalidDate"),
          validate: val => isValidIsoDateString(val) ? null : t("alertInvalidDate")
        }
      ],
      confirmText: t("btnConfirm"),
      cancelText: t("btnCancel"),
      type: "success"
    });
    if (!resDate || !isValidIsoDateString(resDate.startDate)) {
      return false;
    }
    startDateVal = resDate.startDate.trim();
    c.startDate = startDateVal;
  }

  if (!Array.isArray(c.recommendations) || c.recommendations.length === 0) {
    c.recommendations = [{
      id: `REC-${Date.now().toString().slice(-4)}`,
      company: c.recommendedCompany || "alauda",
      position: c.recommendedPosition || "General Position",
      statusCode: 0,
      consultantName: activeUser.name,
      timestamp: formatTimestamp(new Date()),
      notes: "Pipeline stage initialized",
      isActive: true
    }];
  }

  const targetRec = targetRecId
    ? c.recommendations.find(r => r.id === targetRecId)
    : c.recommendations[0];

  if (!targetRec) return false;

  const oldCode = targetRec.statusCode;
  targetRec.statusCode = newCode;
  targetRec.timestamp = formatTimestamp(new Date());
  if (reasonInput) targetRec.reason = reasonInput.trim();
  if (STATUS_CODES[newCode]?.isFailed || newCode === 41) {
    targetRec.isActive = false;
  } else {
    targetRec.isActive = true;
  }

  if (newCode === 40 && !isValidIsoDateString(c.startDate)) {
    c.startDate = new Date().toISOString().slice(0, 10);
  }

  // Rule: Accepting Offer (31) auto-closes competing active recommendations on other companies
  if (newCode === 31) {
    c.recommendations.forEach(otherR => {
      if (otherR.id !== targetRec.id && otherR.isActive) {
        otherR.statusCode = 90;
        otherR.isActive = false;
        otherR.notes = `${otherR.notes || ""} (Closed automatically as candidate accepted offer elsewhere)`.trim();
      }
    });
  }

  addAuditLog(
    "STATUS_CHANGE",
    `Candidate ${c.name}`,
    `Changed code from ${oldCode} to ${newCode}. ${reasonInput ? `Reason: ${reasonInput.trim()}` : ""}`
  );
  saveCandidates(candidates);
  renderAllViews();
  showToast(`${t("msgStatusChanged")} ${c.name} -> Code ${newCode}`);
  return true;
}

/**
 * 15B. VISUAL KANBAN PIPELINE BOARD (Fase 5A)
 */
function switchResumeViewMode(mode) {
  resumeViewMode = mode === "kanban" ? "kanban" : "table";
  const tableWrapper = document.getElementById("resumeTableWrapper");
  const emptyStatePanel = document.getElementById("resumeEmptyStatePanel");
  const kanbanBox = document.getElementById("resumeKanbanContainer");
  const tableFooter = document.querySelector("#panel-resumeLib .table-footer");
  const btnTable = document.getElementById("btnViewTable");
  const btnKanban = document.getElementById("btnViewKanban");

  btnTable?.classList.toggle("active-view-btn", resumeViewMode === "table");
  btnKanban?.classList.toggle("active-view-btn", resumeViewMode === "kanban");

  if (tableWrapper) tableWrapper.style.display = resumeViewMode === "table" ? "block" : "none";
  if (tableFooter) tableFooter.style.display = resumeViewMode === "table" ? "flex" : "none";
  if (kanbanBox) kanbanBox.style.display = resumeViewMode === "kanban" ? "flex" : "none";
  if (emptyStatePanel && resumeViewMode === "kanban") emptyStatePanel.style.display = "none";

  if (resumeViewMode === "kanban") {
    renderKanbanBoard(getFilteredCandidates());
  } else {
    renderResumeTable();
  }
}

function renderKanbanBoard(filteredCandidates) {
  const container = document.getElementById("resumeKanbanContainer");
  if (!container) return;

  const list = Array.isArray(filteredCandidates) ? filteredCandidates : getFilteredCandidates();

  const kanbanCols = [
    { stageKey: "new", title: t("kanbanNew"), dropCode: 0, color: "var(--brand-primary)" },
    { stageKey: "pending", title: t("kanbanPending"), dropCode: 10, color: "#4f46e5" },
    { stageKey: "pass", title: t("kanbanPass"), dropCode: 12, color: "#06b6d4" },
    { stageKey: "interview", title: t("kanbanInterview"), dropCode: 20, color: "#0ea5e9" },
    { stageKey: "offer", title: t("kanbanOffer"), dropCode: 30, color: "#8b5cf6" },
    { stageKey: "entry", title: t("kanbanEntry"), dropCode: 40, color: "var(--success-color)" },
    { stageKey: "failed", title: t("kanbanFailed"), dropCode: 19, color: "var(--danger-dot)" }
  ];

  container.innerHTML = kanbanCols.map(col => {
    const colItems = list.filter(c => getStageTabForCode(computeCandidateBadge(c)) === col.stageKey);
    return `
      <div class="kanban-column" data-stage-key="${col.stageKey}" data-drop-code="${col.dropCode}">
        <div class="kanban-col-header" style="border-top: 3px solid ${col.color};">
          <span>${col.title}</span>
          <span class="status-count-badge kanban-count-pill">${colItems.length}</span>
        </div>
        <div class="kanban-col-body">
          ${colItems.length === 0 ? `<div style="font-size: 11.5px; color: var(--text-muted); text-align: center; padding: 18px 8px;">${currentLang === "id" ? "Tarik kartu kandidat ke sini" : "Drop candidate card here"}</div>` : colItems.map(c => {
            const code = computeCandidateBadge(c);
            return `
              <article class="kanban-card" draggable="true" data-candidate-id="${c.id}">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 6px;">
                  <button type="button" class="candidate-link" style="text-align: left; font-weight: 700; font-size: 13px;" data-kanban-profile="${c.id}">
                    ${escapeHtml(c.name)}
                  </button>
                  <span class="status-count-badge" style="font-size: 11px; ${STATUS_CODES[code]?.isFailed ? 'background-color: var(--danger-dot); color: #ffffff;' : 'background-color: var(--brand-primary); color: #161922; font-weight: 800;'}">${code}</span>
                </div>
                <div style="font-size: 11.5px; color: var(--text-secondary);">
                  <strong>${escapeHtml(c.recommendedCompany || "-")}</strong> • ${escapeHtml(c.recommendedPosition || "-")}
                </div>
                <div style="font-size: 11px; color: var(--text-muted);">
                  ${c.yearsOfService} yrs exp • ${escapeHtml(c.education || "-")}
                </div>
                <div class="card-quick-actions">
                  <select class="ctrl-select kanban-stage-select" data-candidate-id="${c.id}" aria-label="Move stage for ${escapeHtml(c.name)}" style="min-width: 0; height: 26px; font-size: 11px; padding: 0 8px; flex: 1;">
                    <option value="">Move to stage...</option>
                    <option value="10">10 - Recommended</option>
                    <option value="12">12 - CV Pass</option>
                    <option value="20">20 - Interview</option>
                    <option value="30">30 - Offer Proposed</option>
                    <option value="31">31 - Offer Accepted</option>
                    <option value="40">40 - Started Work</option>
                    <option value="19">19 - Failed</option>
                  </select>
                </div>
              </article>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }).join("");

  // Bind HTML5 Drag-and-Drop
  let draggedCandidateId = null;
  container.querySelectorAll(".kanban-card").forEach(card => {
    card.addEventListener("dragstart", e => {
      draggedCandidateId = card.getAttribute("data-candidate-id");
      card.classList.add("dragging");
      if (e.dataTransfer) e.dataTransfer.setData("text/plain", draggedCandidateId || "");
    });
    card.addEventListener("dragend", () => {
      card.classList.remove("dragging");
      draggedCandidateId = null;
    });
  });

  container.querySelectorAll(".kanban-column").forEach(colEl => {
    colEl.addEventListener("dragover", e => {
      e.preventDefault();
      colEl.classList.add("drag-over");
    });
    colEl.addEventListener("dragleave", e => {
      if (!e.relatedTarget || !colEl.contains(e.relatedTarget)) {
        colEl.classList.remove("drag-over");
      }
    });
    colEl.addEventListener("drop", async e => {
      e.preventDefault();
      colEl.classList.remove("drag-over");
      const cid = draggedCandidateId || e.dataTransfer?.getData("text/plain");
      const targetStage = colEl.getAttribute("data-stage-key");
      const targetCode = parseInt(colEl.getAttribute("data-drop-code"), 10);
      const cand = candidates.find(item => item.id === cid);
      if (cand && targetStage && getStageTabForCode(computeCandidateBadge(cand)) === targetStage) {
        return;
      }
      if (cid && !isNaN(targetCode)) {
        await transitionCandidateStage(cid, targetCode);
      }
    });
  });

  // Bind Keyboard-accessible move dropdown & card profile links
  if (!container.dataset.delegatedProfileBound) {
    container.dataset.delegatedProfileBound = "1";
    container.addEventListener("click", ev => {
      const btn = ev.target.closest("[data-kanban-profile]");
      if (btn) openCandidateProfileModal(btn.getAttribute("data-kanban-profile"));
    });
  }
  container.querySelectorAll(".kanban-stage-select").forEach(sel => {
    sel.addEventListener("change", async () => {
      const cid = sel.getAttribute("data-candidate-id");
      const code = parseInt(sel.value, 10);
      if (cid && !isNaN(code)) {
        const ok = await transitionCandidateStage(cid, code);
        if (!ok) sel.value = "";
      }
    });
  });
}

/**
 * 15C. PLACEMENT FEE & 90-DAY PROBATION WARRANTY TRACKER (Fase 5C)
 */
function parseMonthlySalaryIDR(salStr) {
  if (!salStr) return 0;
  const raw = String(salStr).trim();
  if (/^(negotiable|-|tbd|competitive)$/i.test(raw)) return 0;
  const mMatch = raw.match(/(\d+(?:[.,]\d+)?)\s*(?:m|jt|juta)\b/i);
  if (mMatch) return Math.round(parseFloat(mMatch[1].replace(",", ".")) * 1000000);
  const cleaned = raw.replace(/\./g, "").replace(/,/g, "");
  const numMatch = cleaned.match(/(\d{7,})/);
  if (numMatch) return parseInt(numMatch[1], 10);
  return 0;
}

function renderWarrantyTracker() {
  const tbody = document.getElementById("warrantyTrackerTableBody");
  if (!tbody) return;

  const feeRate = parseFloat(systemSettings?.agencyFeePercent) || 18;
  const warrantyDays = parseInt(systemSettings?.warrantyDays, 10) || 90;

  const placementItems = [];
  candidates.forEach(c => {
    if (c.isDeleted) return;
    (c.recommendations || []).forEach(r => {
      if ([30, 31, 40, 41, 49].includes(r.statusCode)) {
        placementItems.push({ candidate: c, rec: r });
      }
    });
  });

  if (placementItems.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 24px; color: var(--text-muted);">No candidates currently in Offer or Probation Warranty stages (Codes 30, 31, 40, 41, 49).</td></tr>`;
    return;
  }

  tbody.innerHTML = placementItems.map(({ candidate: c, rec: r }) => {
    const startDtStr = r.startDate || c.startDate || (r.timestamp ? r.timestamp.split(" ")[0] : "");
    const startDt = startDtStr ? new Date(startDtStr) : null;
    const warrantyEndDt = startDt && !isNaN(startDt) ? new Date(startDt.getTime() + warrantyDays * 24 * 60 * 60 * 1000) : null;
    const warrantyEndStr = warrantyEndDt ? warrantyEndDt.toISOString().slice(0, 10) : "-";

    const monthlySal = parseMonthlySalaryIDR(c.salaryExpectation);
    const annualComp = monthlySal * 12;
    const estFee = Math.round(annualComp * (feeRate / 100));
    const formattedFee = monthlySal > 0 ? ("IDR " + estFee.toLocaleString("id-ID")) : "Negotiable";

    const invStatus = r.invoiceStatus || (r.statusCode === 41 ? "Paid" : (r.statusCode === 40 ? "Invoiced" : "Draft"));
    const invColor = invStatus === "Paid" ? "var(--success-color)" : (invStatus === "Invoiced" ? "var(--warning-color)" : "var(--text-muted)");

    return `
      <tr>
        <th scope="row">
          <button type="button" class="candidate-link" data-warranty-profile="${escapeHtml(c.id)}">${escapeHtml(c.name)}</button>
        </th>
        <td><strong>${escapeHtml(r.company)}</strong><br><small style="color:var(--text-muted);">${escapeHtml(r.position)}</small></td>
        <td>
          <span class="status-count-badge" style="${STATUS_CODES[r.statusCode]?.isFailed ? 'background-color: var(--danger-dot); color: #ffffff;' : 'background-color: var(--brand-primary); color: #161922; font-weight: 800;'}">${r.statusCode}</span>
          <small style="display:block; font-size:10px; color:var(--text-muted);">${getStatusName(r.statusCode)}</small>
        </td>
        <td>
          Start: <strong>${escapeHtml(startDtStr)}</strong><br>
          <small style="color:var(--text-secondary);">Ends: ${warrantyEndStr}</small>
        </td>
        <td><strong>${formattedFee}</strong><br><small style="color:var(--text-muted);">${feeRate}% of 12mo</small></td>
        <td><span style="font-weight: 700; color: ${invColor};">${escapeHtml(invStatus)}</span></td>
        <td>
          <div style="display: flex; gap: 4px; flex-wrap: wrap; justify-content: center;">
            ${r.statusCode === 40 ? `<button type="button" class="btn-outlined" style="height:24px; font-size:10.5px; padding:0 6px; color:var(--success-color);" data-warranty-action="pass41" data-cid="${escapeHtml(c.id)}" data-rec-id="${escapeHtml(r.id)}">Pass (41)</button>` : ""}
            ${r.statusCode === 40 ? `<button type="button" class="btn-outlined" style="height:24px; font-size:10.5px; padding:0 6px; color:var(--danger-dot);" data-warranty-action="fail49" data-cid="${escapeHtml(c.id)}" data-rec-id="${escapeHtml(r.id)}">Resign (49)</button>` : ""}
            ${invStatus !== "Paid" && ![49].includes(r.statusCode) ? `<button type="button" class="btn-solid" style="height:24px; font-size:10.5px; padding:0 8px;" data-warranty-action="markPaid" data-cid="${escapeHtml(c.id)}" data-rec-id="${escapeHtml(r.id)}">Mark Paid</button>` : ""}
          </div>
        </td>
      </tr>
    `;
  }).join("");
  if (!tbody.dataset.delegatedBound) {
    tbody.dataset.delegatedBound = "1";
    tbody.addEventListener("click", ev => {
      const profBtn = ev.target.closest("[data-warranty-profile]");
      if (profBtn) {
        openCandidateProfileModal(profBtn.getAttribute("data-warranty-profile"));
        return;
      }
      const actBtn = ev.target.closest("[data-warranty-action]");
      if (actBtn) {
        updateWarrantyAction(
          actBtn.getAttribute("data-cid"),
          actBtn.getAttribute("data-rec-id"),
          actBtn.getAttribute("data-warranty-action")
        );
      }
    });
  }
}

async function updateWarrantyAction(candidateId, recId, actionType) {
  const c = candidates.find(item => item.id === candidateId);
  const r = c?.recommendations?.find(rec => rec.id === recId);
  if (!c || !r) return;

  if (actionType === "pass41") {
    if (await transitionCandidateStage(c.id, 41, r.id)) {
      r.invoiceStatus = "Paid";
      saveCandidates(candidates);
    }
  } else if (actionType === "fail49") {
    if (await transitionCandidateStage(c.id, 49, r.id)) {
      r.invoiceStatus = "Warranty Replacement Required";
      saveCandidates(candidates);
    }
  } else if (actionType === "markPaid") {
    r.invoiceStatus = "Paid";
    addAuditLog("INVOICE_PAID", `Candidate ${c.name}`, `Marked placement fee invoice as Paid for ${r.company}`);
    saveCandidates(candidates);
    showToast(t("msgPlacementPaid").replace("{name}", c.name));
  }

  renderWarrantyTracker();
  syncTableResponsiveLabels();
}

/**
 * 15D. DIGITAL E-SIGNATURE OFFER ACCEPTANCE (Fase 5B / Code 31)
 */
function handleAcceptOfferEsign() {
  const acceptBtn = document.getElementById("btnAcceptOfferEsign");
  const candId = acceptBtn?.getAttribute("data-candidate-id");
  const startDate = document.getElementById("offerStartDateInput")?.value;
  const sigName = document.getElementById("offerSignatureInput")?.value.trim();

  if (!candId) return;
  if (!startDate || !isValidIsoDateString(startDate)) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertOfferStartDateRequired"), type: "warning" });
    return;
  }
  if (!isValidPersonName(sigName)) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertOfferSignatureRequired"), type: "warning" });
    return;
  }

  const c = candidates.find(item => item.id === candId);
  if (!c) return;

  c.startDate = startDate;
  c.digitalSignature = sigName;
  if (!Array.isArray(c.recommendations)) c.recommendations = [];

  const rec = getActiveRecommendationForOffer(c);
  const nowFormatted = formatTimestamp(new Date());

  if (rec) {
    rec.statusCode = 31; // Offer Accepted
    rec.timestamp = nowFormatted;
    rec.isActive = true;
    rec.digitalSignature = sigName;
    rec.startDate = startDate;
    rec.notes = `Offer signed digitally by "${sigName}". Confirmed start date: ${startDate} (Code 31 - Offer Accepted).`;
    c.recommendations.forEach(otherR => {
      if (otherR.id !== rec.id && otherR.isActive) {
        otherR.statusCode = 90;
        otherR.isActive = false;
        otherR.notes = `${otherR.notes || ""} (Closed automatically after E-Signed Offer Acceptance)`.trim();
      }
    });
  } else {
    c.recommendations.push({
      id: `REC-${Date.now()}`,
      company: c.recommendedCompany || "alauda",
      position: c.recommendedPosition || "Software Engineer",
      statusCode: 31,
      timestamp: nowFormatted,
      consultantName: activeUser.name,
      digitalSignature: sigName,
      startDate: startDate,
      notes: `Offer signed digitally by "${sigName}". Start Date: ${startDate}.`,
      isActive: true
    });
  }

  saveCandidates(candidates);
  addAuditLog("OFFER_ESIGNED", `Candidate ${c.name}`, `Offer Accepted (Code 31) via E-Signature "${sigName}", Start Date: ${startDate}`);

  notifications.unshift({
    id: `NT-${Date.now()}`,
    title: `Offer Accepted (E-Signed): ${c.name}`,
    message: `${c.name} signed offer letter with start date ${startDate}. Competing active pipelines closed automatically.`,
    time: nowFormatted,
    timestamp: nowFormatted,
    read: false,
    candidateId: c.id
  });
  saveNotifications(notifications);

  openOfferLetterModal(c.id);
  renderAllViews();
  showToast(`E-Signature captured! ${c.name} advanced to Code 31 (Offer Accepted).`);
}

/**
 * 15E. LIVE JOB REQUISITION POSTING (Fase 5D)
 */

/**
 * 15B. EDIT & DELETE OPEN JOB REQUISITIONS
 */
function openEditJobModal(jobId) {
  const job = openJobs.find(j => j.id === jobId);
  if (!job) {
    showToast("Lowongan tidak ditemukan.");
    return;
  }

  const modal = document.getElementById("editJobModal");
  if (!modal) return;

  const setValue = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val || "";
  };

  syncMasterDatalists();
  setValue("editJobId", job.id);
  setValue("editJobTitle", job.title);
  setValue("editJobCompany", job.company);
  setValue("editJobDepartment", job.department || "Engineering");
  setValue("editJobLocation", job.location || "Jakarta");
  setValue("editJobType", job.type || "Full-time");

  const parsedSal = parseSalaryRangeToMinMax(job.salaryRange || "");
  setValue("editJobSalaryMin", parsedSal.min);
  setValue("editJobSalaryMax", parsedSal.max);

  const rawExp = String(job.experienceReq || job.experienceRequired || "3");
  const expNumMatch = rawExp.match(/\d+/);
  setValue("editJobExp", expNumMatch ? expNumMatch[0] : "3");

  setValue("editJobTags", (job.tags || []).join(", "));
  setValue("editJobDesc", job.description || "");

  modal.showModal();
}

function handleEditJobSubmit(e) {
  e.preventDefault();
  const jobId = document.getElementById("editJobId")?.value;
  const title = document.getElementById("editJobTitle")?.value.trim();
  const company = resolveCanonicalCompanyName(document.getElementById("editJobCompany")?.value.trim());
  const department = document.getElementById("editJobDepartment")?.value.trim() || "Engineering";
  const location = document.getElementById("editJobLocation")?.value.trim() || "Jakarta";
  const type = document.getElementById("editJobType")?.value || "Full-time";
  const minSal = parseRupiahDigits(document.getElementById("editJobSalaryMin")?.value);
  const maxSal = parseRupiahDigits(document.getElementById("editJobSalaryMax")?.value);
  const expRaw = document.getElementById("editJobExp")?.value;
  const expNum = expRaw === "" || expRaw === undefined ? 0 : parseInt(expRaw, 10);
  const tagsRaw = document.getElementById("editJobTags")?.value.trim() || "";
  const description = document.getElementById("editJobDesc")?.value.trim();

  if (!jobId || !title || !company || !description) {
    showAlertDialog({
      title: t("alertNotification"),
      message: t("alertFillJobRequired"),
      type: "warning"
    });
    return;
  }

  if (minSal > 0 && maxSal > 0 && maxSal < minSal) {
    showAlertDialog({
      title: t("alertNotification"),
      message: t("alertInvalidSalaryRange"),
      type: "warning"
    });
    return;
  }

  if (isNaN(expNum) || expNum < 0 || expNum > 40) {
    showAlertDialog({
      title: t("alertNotification"),
      message: t("alertInvalidExperience"),
      type: "warning"
    });
    return;
  }

  const salaryRange = formatSalaryRangeDisplay(minSal, maxSal);
  const expLabel = `${expNum}+ Years`;

  const idx = openJobs.findIndex(j => j.id === jobId);
  if (idx < 0) {
    showAlertDialog({
      title: t("alertNotification"),
      message: t("msgJobNotFound"),
      type: "warning"
    });
    return;
  }

  openJobs[idx] = {
    ...openJobs[idx],
    title,
    company,
    department,
    location,
    type,
    salaryRange,
    experienceReq: expLabel,
    experienceRequired: expLabel,
    tags: tagsRaw ? tagsRaw.split(",").map(s => s.trim()).filter(Boolean) : [department],
    description
  };

  saveOpenJobs(openJobs);

  if (!masterCompanies.some(c => c.toLowerCase() === company.toLowerCase())) {
    masterCompanies.push(company);
    saveMasterCompanies(masterCompanies);
  }
  if (!masterPositions.some(p => p.toLowerCase() === title.toLowerCase())) {
    masterPositions.push(title);
    saveMasterPositions(masterPositions);
  }

  syncMasterDatalists();
  addAuditLog("UPDATE_JOB_ORDER", `Job ${title}`, `Updated requisition details at ${company}`);
  document.getElementById("editJobModal")?.close();
  renderAllViews();
  showToast(`Lowongan "${title}" berhasil diperbarui!`);
}

async function handleDeleteJob() {
  const jobId = document.getElementById("editJobId")?.value;
  const job = openJobs.find(j => j.id === jobId);
  if (!job) return;

  const ok = await showConfirmDialog({
    title: t("confirmDeleteJobTitle"),
    message: t("confirmDeleteJobMsg").replace("{job}", job.title).replace("{company}", job.company),
    confirmText: t("btnDelete"),
    cancelText: t("btnCancel"),
    type: "danger"
  });

  if (!ok) {
    return;
  }

  openJobs = openJobs.filter(j => j.id !== jobId);
  saveOpenJobs(openJobs);

  syncMasterDatalists();
  addAuditLog("DELETE_JOB_ORDER", `Job ${job.title}`, `Removed requisition at ${job.company}`);
  document.getElementById("editJobModal")?.close();
  renderAllViews();
  showToast(`Lowongan "${job.title}" telah dihapus.`);
}

function handlePostJobSubmit(e) {
  e.preventDefault();
  const title = document.getElementById("postJobTitle")?.value.trim();
  const company = resolveCanonicalCompanyName(document.getElementById("postJobCompany")?.value.trim());
  const department = document.getElementById("postJobDepartment")?.value.trim() || "Engineering";
  const location = document.getElementById("postJobLocation")?.value.trim() || "Jakarta";
  const type = document.getElementById("postJobType")?.value || "Full-time";
  const minSal = parseRupiahDigits(document.getElementById("postJobSalaryMin")?.value);
  const maxSal = parseRupiahDigits(document.getElementById("postJobSalaryMax")?.value);
  const expRaw = document.getElementById("postJobExp")?.value;
  const expNum = expRaw === "" || expRaw === undefined ? 0 : parseInt(expRaw, 10);
  const tagsRaw = document.getElementById("postJobTags")?.value.trim() || "";
  const description = document.getElementById("postJobDesc")?.value.trim();

  if (!title || !company || !description) {
    showAlertDialog({
      title: t("alertNotification"),
      message: t("alertFillJobRequired"),
      type: "warning"
    });
    return;
  }

  if (minSal > 0 && maxSal > 0 && maxSal < minSal) {
    showAlertDialog({
      title: t("alertNotification"),
      message: t("alertInvalidSalaryRange"),
      type: "warning"
    });
    return;
  }

  if (isNaN(expNum) || expNum < 0 || expNum > 40) {
    showAlertDialog({
      title: t("alertNotification"),
      message: t("alertInvalidExperience"),
      type: "warning"
    });
    return;
  }

  const salaryRange = formatSalaryRangeDisplay(minSal, maxSal);
  const expLabel = `${expNum}+ Years`;

  const newJob = {
    id: generateUniqueJobId(),
    title,
    company,
    department,
    location,
    type,
    salaryRange,
    experienceReq: expLabel,
    experienceRequired: expLabel,
    postedDate: new Date().toISOString().slice(0, 10),
    status: "Active",
    tags: tagsRaw ? tagsRaw.split(",").map(s => s.trim()).filter(Boolean) : [department],
    description
  };

  openJobs.unshift(newJob);
  saveOpenJobs(openJobs);

  if (!masterCompanies.some(c => c.toLowerCase() === company.toLowerCase())) {
    masterCompanies.push(company);
    saveMasterCompanies(masterCompanies);
  }
  if (!masterPositions.some(p => p.toLowerCase() === title.toLowerCase())) {
    masterPositions.push(title);
    saveMasterPositions(masterPositions);
  }

  syncMasterDatalists();
  addAuditLog("POST_JOB_ORDER", `Job ${title}`, `Published new open requisition at ${company}`);
  e.target.reset();
  document.getElementById("postJobModal")?.close();

  renderAllViews();
  showToast(`Published job order "${title}" to Public Career Portal!`);
}

/**
 * 15F. SOFT DELETE, PERMANENT DELETE, SYSTEM SETTINGS & JSON BACKUP
 */
function toggleSoftDeleteCandidate(candidateId) {
  const c = candidates.find(item => item.id === candidateId);
  if (!c) return;
  c.isDeleted = !c.isDeleted;
  selectedCandidateIds.delete(candidateId);
  saveCandidates(candidates);
  addAuditLog(
    c.isDeleted ? "SOFT_DELETE" : "RESTORE_CANDIDATE",
    `Candidate ${c.name}`,
    c.isDeleted ? "Moved candidate to archive" : "Restored candidate from archive"
  );
  updateBatchToolbarUI();
  renderAllViews();
  showToast(c.isDeleted ? `${c.name} archived (Soft Delete).` : `${c.name} restored to active library.`);
}

async function hardDeleteCandidate(candidateId) {
  if (activeUser.role !== "superadmin") {
    showAlertDialog({
      title: t("alertAccessDenied"),
      message: t("alertSuperAdminDeleteOnly"),
      type: "danger"
    });
    return false;
  }
  const idx = candidates.findIndex(item => item.id === candidateId);
  if (idx < 0) return false;

  const candidate = candidates[idx];
  const ok = await showConfirmDialog({
    title: t("confirmDeleteCandidateTitle"),
    message: t("confirmDeleteCandidateMsg").replace("{name}", candidate.name).replace("{id}", candidate.id),
    confirmText: t("btnDelete"),
    cancelText: t("btnCancel"),
    type: "danger"
  });
  if (!ok) {
    return false;
  }

  const removed = candidates.splice(idx, 1)[0];
  selectedCandidateIds.delete(candidateId);
  saveCandidates(candidates);
  addAuditLog("HARD_DELETE", `Candidate ${removed.name}`, `Permanently removed record ${removed.id}`);
  updateBatchToolbarUI();
  renderAllViews();
  showToast(t("msgCandidateDeleted").replace("{name}", removed.name));
  return true;
}

function syncSystemSettingsInputs() {
  const dupInput = document.getElementById("settingDupMonthsInput");
  const feeInput = document.getElementById("settingFeePercentInput");
  if (dupInput) dupInput.value = systemSettings.duplicateWindowMonths ?? 6;
  if (feeInput) feeInput.value = systemSettings.agencyFeePercent ?? 18;
}

function handleSaveSystemSettings() {
  const months = Math.min(24, Math.max(1, parseInt(document.getElementById("settingDupMonthsInput")?.value, 10) || 6));
  const fee = Math.min(35, Math.max(5, parseFloat(document.getElementById("settingFeePercentInput")?.value) || 18));

  systemSettings = { ...systemSettings, duplicateWindowMonths: months, agencyFeePercent: fee };
  saveSystemSettings(systemSettings);
  addAuditLog("UPDATE_POLICY", "System Governance", `Set duplicate check window=${months}mo, agency fee=${fee}%`);
  renderWarrantyTracker();
  showToast(t("msgPolicySaved").replace("{months}", months).replace("{fee}", fee));
}

function exportFullDatabaseJson() {
  const bundle = {
    app: "NextKerja ATS",
    version: "Phase 5 (P4)",
    exportedAt: new Date().toISOString(),
    exportedBy: activeUser.name,
    candidates,
    openJobs,
    scheduledInterviews,
    notifications,
    masterCompanies,
    masterPositions,
    users: USERS,
    systemSettings,
    auditLogs: getStoredAuditLogs()
  };

  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json;charset=utf-8" });
  triggerBlobDownload(blob, `NextKerja_Backup_${new Date().toISOString().slice(0, 10)}.json`);

  document.getElementById("userProfileDropdown")?.classList.remove("open");
  addAuditLog("JSON_BACKUP_EXPORT", "Full Database", `Exported ${candidates.length} candidates & system config`);
  showToast("Full JSON backup downloaded.");
}

function importFullDatabaseJson(file) {
  if (activeUser.role !== "superadmin") {
    showAlertDialog({ title: t("alertAccessDenied"), message: t("alertSuperAdminOnly") || "Super Admin role required to restore database backups.", type: "danger" });
    return;
  }
  if (!file || file.size > 15 * 1024 * 1024) {
    showAlertDialog({ title: t("alertNotification"), message: t("alertInvalidBackupJson"), type: "danger" });
    return;
  }
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const parsed = JSON.parse(String(ev.target?.result || "{}"));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !Array.isArray(parsed.candidates)) {
        showAlertDialog({ title: t("alertNotification"), message: t("alertInvalidBackupJson"), type: "danger" });
        return;
      }
      const validCands = parsed.candidates.filter(c => c && typeof c === "object" && typeof c.id === "string" && typeof c.name === "string");
      candidates = validCands;
      saveCandidates(candidates);
      if (Array.isArray(parsed.openJobs)) { openJobs = parsed.openJobs.filter(j => j && typeof j === "object"); saveOpenJobs(openJobs); }
      if (Array.isArray(parsed.scheduledInterviews)) { scheduledInterviews = parsed.scheduledInterviews.filter(i => i && typeof i === "object"); saveInterviews(scheduledInterviews); }
      if (Array.isArray(parsed.notifications)) { notifications = parsed.notifications.filter(n => n && typeof n === "object"); saveNotifications(notifications); }
      if (Array.isArray(parsed.masterCompanies)) { masterCompanies = parsed.masterCompanies.filter(x => typeof x === "string"); saveMasterCompanies(masterCompanies); }
      if (Array.isArray(parsed.masterPositions)) { masterPositions = parsed.masterPositions.filter(x => typeof x === "string"); saveMasterPositions(masterPositions); }
      if (Array.isArray(parsed.users)) {
        const validUsers = parsed.users.filter(u => u && typeof u === "object" && typeof u.id === "string" && typeof u.role === "string");
        const hasAdmin = validUsers.some(u => u.role === "superadmin" && u.active !== false);
        if (hasAdmin) {
          USERS = validUsers;
          saveUsers(USERS);
        }
      }
      if (parsed.systemSettings && typeof parsed.systemSettings === "object" && !Array.isArray(parsed.systemSettings)) {
        const safeSettings = {};
        if (typeof parsed.systemSettings.duplicateWindowMonths === "number") safeSettings.duplicateWindowMonths = parsed.systemSettings.duplicateWindowMonths;
        if (typeof parsed.systemSettings.agencyFeePercent === "number") safeSettings.agencyFeePercent = parsed.systemSettings.agencyFeePercent;
        if (typeof parsed.systemSettings.warrantyDays === "number") safeSettings.warrantyDays = parsed.systemSettings.warrantyDays;
        if (parsed.systemSettings.usageMode === "personal" || parsed.systemSettings.usageMode === "multiuser") {
          safeSettings.usageMode = parsed.systemSettings.usageMode;
        }
        systemSettings = { ...systemSettings, ...safeSettings };
        saveSystemSettings(systemSettings);
      }

      document.getElementById("userProfileDropdown")?.classList.remove("open");
      addAuditLog("JSON_BACKUP_RESTORE", "Full Database", `Restored ${candidates.length} candidates from ${file.name}`);
      syncMasterDatalists();
      syncSystemSettingsInputs();
      renderAllViews();
      applyRolePermissions();
      showToast(`Restored database backup (${candidates.length} candidates)!`);
    } catch (err) {
      showAlertDialog({ title: t("alertNotification"), message: t("alertFailedParseBackup").replace("{error}", err.message), type: "danger" });
    }
  };
  reader.readAsText(file);
}

// Expose handlers globally for HTML event attributes
window.openApplyJobModal = openApplyJobModal;
window.openEditJobModal = openEditJobModal;
window.openCandidateProfileModal = openCandidateProfileModal;
window.openScheduleInterviewModal = openScheduleInterviewModal;
window.downloadIcsCalendar = downloadIcsCalendar;
window.markInterviewComplete = markInterviewComplete;
window.openOfferLetterModal = openOfferLetterModal;
window.downloadCandidateResume = downloadCandidateResume;
window.previewCandidateCvFile = previewCandidateCvFile;
window.CvFileDB = CvFileDB;
window.runDemoScenario = runDemoScenario;
window.resetAllDemoData = resetAllDemoData;
window.switchWorkspaceView = switchWorkspaceView;
window.switchResumeViewMode = switchResumeViewMode;
window.updateWarrantyAction = updateWarrantyAction;
window.toggleSoftDeleteCandidate = toggleSoftDeleteCandidate;
window.hardDeleteCandidate = hardDeleteCandidate;

/**
 * 16. FASE 6: MULTI-SELECT BATCH OPERATIONS & CANDIDATE OUTREACH HUB
 */
function updateBatchToolbarUI() {
  const toolbar = document.getElementById("batchActionToolbar");
  const countEl = document.getElementById("batchSelectedCount");
  const selectAllCb = document.getElementById("selectAllCandidatesCb");

  if (toolbar) {
    toolbar.style.display = selectedCandidateIds.size > 0 ? "flex" : "none";
  }
  if (countEl) {
    countEl.textContent = `${selectedCandidateIds.size} ${t("lblBatchSelected") || "selected"}`;
  }
  if (selectAllCb) {
    const visibleChecks = Array.from(document.querySelectorAll("#resumeTableBody .candidate-row-check"));
    if (visibleChecks.length === 0) {
      selectAllCb.checked = false;
      selectAllCb.indeterminate = false;
    } else {
      const checkedCount = visibleChecks.filter(cb => selectedCandidateIds.has(cb.value)).length;
      selectAllCb.checked = checkedCount === visibleChecks.length;
      selectAllCb.indeterminate = checkedCount > 0 && checkedCount < visibleChecks.length;
    }
  }
}

function clearBatchSelection() {
  selectedCandidateIds.clear();
  document.querySelectorAll("#resumeTableBody .candidate-row-check").forEach(cb => {
    cb.checked = false;
  });
  const selectAllCb = document.getElementById("selectAllCandidatesCb");
  if (selectAllCb) {
    selectAllCb.checked = false;
    selectAllCb.indeterminate = false;
  }
  updateBatchToolbarUI();
}

async function handleBatchTag() {
  if (selectedCandidateIds.size === 0) return;
  const count = selectedCandidateIds.size;
  const res = await showInputDialog({
    title: t("dialogBatchTagTitle"),
    message: t("dialogBatchTagMsg").replace("{count}", count),
    fields: [
      {
        name: "tag",
        type: "text",
        placeholder: "e.g. Fast Track, Mandarin Fluent",
        required: true,
        requiredMessage: t("alertReasonRequired")
      }
    ],
    confirmText: t("btnConfirm"),
    cancelText: t("btnCancel"),
    type: "info"
  });
  if (!res || !res.tag) return;
  const tag = res.tag.trim();

  let updatedCount = 0;
  candidates.forEach(c => {
    if (!selectedCandidateIds.has(c.id)) return;
    if (!Array.isArray(c.tags)) c.tags = [];
    if (!c.tags.includes(tag)) c.tags.push(tag);
    updatedCount++;
  });

  saveCandidates(candidates);
  addAuditLog("BATCH_TAG", `${updatedCount} Candidates`, `Applied tag "${tag}" in bulk`);
  clearBatchSelection();
  renderAllViews();
  showToast(`Added tag "${tag}" to ${updatedCount} candidate(s).`);
}

async function handleBatchArchive() {
  if (selectedCandidateIds.size === 0) return;
  const count = selectedCandidateIds.size;
  const ok = await showConfirmDialog({
    title: t("confirmBatchArchiveTitle"),
    message: t("confirmBatchArchiveMsg").replace("{count}", count),
    confirmText: t("btnConfirm"),
    cancelText: t("btnCancel"),
    type: "warning"
  });
  if (!ok) {
    return;
  }

  let archivedCount = 0;
  let lockedSkipped = 0;
  candidates.forEach(c => {
    if (!selectedCandidateIds.has(c.id)) return;
    const badge = computeCandidateBadge(c);
    if (badge === 40 || badge === 41) {
      lockedSkipped++;
      return;
    }
    c.isDeleted = true;
    archivedCount++;
  });

  saveCandidates(candidates);
  addAuditLog("BATCH_ARCHIVE", `${archivedCount} Candidates`, `Archived ${archivedCount}, skipped ${lockedSkipped} locked`);
  clearBatchSelection();
  renderAllViews();
  showToast(`Archived ${archivedCount} candidate(s)${lockedSkipped ? ` (${lockedSkipped} locked onboarded records skipped)` : ""}.`);
}

async function handleBatchRecommend() {
  if (selectedCandidateIds.size === 0) return;
  const count = selectedCandidateIds.size;
  const companyOptions = masterCompanies.map(c => ({ value: c, label: c }));
  const res = await showInputDialog({
    title: t("dialogBatchRecTitle"),
    message: t("dialogBatchRecMsg").replace("{count}", count),
    fields: [
      {
        name: "company",
        type: "select",
        label: t("lblClientCompany"),
        options: companyOptions.length > 0 ? companyOptions : [{ value: "alauda", label: "alauda" }],
        value: masterCompanies[0] || "alauda",
        required: true
      },
      {
        name: "position",
        type: "text",
        label: t("colRecPosition") + " (Opsional)",
        placeholder: "Kosongkan untuk mempertahankan posisi kandidat"
      }
    ],
    confirmText: t("btnSubmitRec"),
    cancelText: t("btnCancel"),
    type: "info"
  });
  if (!res || !res.company) return;
  const company = res.company.trim();
  const customPos = (res.position || "").trim();

  const nowStr = formatTimestamp(new Date());
  let passedCount = 0;
  const blockedList = [];

  candidates.forEach(c => {
    if (!selectedCandidateIds.has(c.id)) return;
    const targetPos = customPos || c.recommendedPosition || masterPositions[0] || "Senior Engineer";
    const evalResult = evaluateRecRepeatRules(c, company, targetPos, activeUser.name);

    if (evalResult.blocked || evalResult.requiresReason || (evalResult.requiresManager && activeUser.role === "consultant")) {
      blockedList.push(c.name);
      return;
    }

    c.recommendedCompany = company;
    c.recommendedPosition = targetPos;
    if (!Array.isArray(c.recommendations)) c.recommendations = [];
    c.recommendations.unshift({
      id: `REC-${Date.now()}-${passedCount}`,
      company,
      position: targetPos,
      statusCode: 10,
      consultantName: activeUser.name,
      timestamp: nowStr,
      reason: "",
      notes: "Batch recommended via Resume Lib.",
      isActive: true
    });
    passedCount++;
  });

  if (passedCount > 0) {
    saveCandidates(candidates);
    addAuditLog("BATCH_RECOMMEND", `${passedCount} Candidates`, `Batch recommended to ${company} (blocked: ${blockedList.length})`);
  }

  clearBatchSelection();
  renderAllViews();
  showToast(`Recommended ${passedCount} candidate(s) to ${company}${blockedList.length ? ` (${blockedList.length} blocked by 6-rule check: ${blockedList.join(", ")})` : ""}.`);
}

function openOutreachModal(candidateId, defaultTemplate = "interview_invite") {
  const c = candidates.find(item => item.id === candidateId);
  if (!c) return;

  const modal = document.getElementById("outreachModal");
  const idInput = document.getElementById("outreachCandidateId");
  const infoBox = document.getElementById("outreachRecipientInfo");
  const tmplSelect = document.getElementById("outreachTemplateSelect");
  if (!modal || !idInput || !infoBox || !tmplSelect) return;

  idInput.value = c.id;
  infoBox.innerHTML = `
    <strong>${escapeHtml(c.name)}</strong> (${escapeHtml(c.id)}) —
    ${escapeHtml(c.recommendedPosition || "-")} at <strong>${escapeHtml(c.recommendedCompany || "-")}</strong><br>
    <span style="color: var(--text-secondary);">Email: ${escapeHtml(c.email || "-")} | WhatsApp: ${escapeHtml(c.whatsapp || c.phone || "-")}</span>
  `;

  tmplSelect.value = defaultTemplate;
  refreshOutreachMessageDraft();
  if (!modal.open) {
    modal.showModal();
  }
}

function refreshOutreachMessageDraft() {
  const cid = document.getElementById("outreachCandidateId")?.value;
  const tmpl = document.getElementById("outreachTemplateSelect")?.value || "interview_invite";
  const textArea = document.getElementById("outreachMessageText");
  const c = candidates.find(item => item.id === cid);
  if (!textArea || !c) return;

  const pos = c.recommendedPosition || "Senior Role";
  const comp = c.recommendedCompany || "our partner client";
  const sender = activeUser?.name || "NextKerja Recruitment Team";

  const templates = {
    interview_invite:
      `Halo ${c.name},\n\nSaya ${sender} dari NextKerja. Klien kami (${comp}) sangat tertarik dengan profil Anda untuk posisi ${pos}.\n\nApakah Anda bersedia untuk jadwal interview online dalam 2 hari ke depan? Mohon info slot waktu yang paling nyaman untuk Anda.\n\nTerima kasih,\n${sender}`,
    offer_followup:
      `Halo ${c.name},\n\nSelamat! Surat penawaran resmi (Offer Letter) untuk posisi ${pos} di ${comp} telah kami terbitkan.\n\nSilakan tinjau detail kompensasi dan lengkapi tanda tangan digital Anda agar proses onboarding dapat segera dijadwalkan.\n\nSalam hangat,\n${sender}`,
    headhunter_intro:
      `Hi ${c.name},\n\nI'm ${sender} at NextKerja Executive Search. Given your background, we have an exciting ${pos} mandate with ${comp} offering competitive compensation and career growth.\n\nWould you be open to a brief 15-minute confidential chat this week?\n\nBest regards,\n${sender}`,
    probation_checkin:
      `Halo ${c.name},\n\nSemoga masa onboarding dan probation Anda sebagai ${pos} di ${comp} berjalan lancar! Sebagai bentuk layanan garansi 90 hari NextKerja, kami ingin memastikan adaptasi tim dan target berjalan optimal.\n\nKabari jika ada hal yang perlu kami bantu koordinasikan.\n\nTerima kasih,\n${sender}`
  };

  textArea.value = templates[tmpl] || templates.interview_invite;
  syncOutreachLinks();
}

function syncOutreachLinks() {
  const cid = document.getElementById("outreachCandidateId")?.value;
  const c = candidates.find(item => item.id === cid);
  const msg = document.getElementById("outreachMessageText")?.value || "";
  const waBtn = document.getElementById("btnOpenWhatsApp");
  const mailBtn = document.getElementById("btnOpenMailto");

  const rawPhone = String(c?.whatsapp || c?.phone || "6281200000000").replace(/[^\d]/g, "");
  const cleanPhone = rawPhone.startsWith("0") ? `62${rawPhone.slice(1)}` : rawPhone;

  if (waBtn) {
    waBtn.href = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  }
  if (mailBtn) {
    const subject = `NextKerja Opportunity: ${c?.recommendedPosition || "Recruitment Update"} - ${c?.recommendedCompany || ""}`;
    mailBtn.href = `mailto:${encodeURIComponent(c?.email || "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msg)}`;
  }
}

function copyOutreachDraft() {
  const text = document.getElementById("outreachMessageText")?.value || "";
  if (!text) return;

  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text)
      .then(() => showToast("Outreach message copied to clipboard."))
      .catch(() => showToast("Select and copy message manually from text box."));
  } else {
    const area = document.getElementById("outreachMessageText");
    area?.select();
    showToast("Message highlighted — press Ctrl+C / Cmd+C to copy.");
  }
}

window.openOutreachModal = openOutreachModal;
window.openAddCandidateModal = openAddCandidateModal;
window.applyColumnPreset = applyColumnPreset;
window.hideColumn = hideColumn;
window.deleteMasterCompany = deleteMasterCompany;
window.deleteMasterPosition = deleteMasterPosition;
window.deleteMasterLanguage = deleteMasterLanguage;
window.deleteMasterCountry = deleteMasterCountry;
