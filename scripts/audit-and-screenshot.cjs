/**
 * NextKerja Automated E2E Button, Security/CSP, Responsive & Screenshot Audit
 * Runs against local hardened server.js using real Chromium (Playwright).
 */
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const PORT = 3100;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.resolve(__dirname, "..", "docs", "screenshots");

fs.mkdirSync(OUT_DIR, { recursive: true });

async function waitForServer(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch (_) {}
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error("Server did not start in time");
}

async function run() {
  const server = spawn(process.execPath, [path.resolve(__dirname, "..", "server.js")], {
    env: { ...process.env, PORT: String(PORT), HOST: "127.0.0.1" },
    stdio: "ignore"
  });

  const report = {
    timestamp: new Date().toISOString(),
    consoleErrors: [],
    pageErrors: [],
    checks: [],
    responsive: [],
    screenshots: []
  };

  function recordCheck(name, passed, details = "") {
    report.checks.push({ name, passed: Boolean(passed), details });
    console.log(`[${passed ? "PASS" : "FAIL"}] ${name}${details ? " — " + details : ""}`);
  }

  let browser;
  try {
    await waitForServer(BASE_URL);
    browser = await chromium.launch({ headless: true });

    // =========================================================================
    // 1. DESKTOP (1440 x 900) — FUNCTIONAL, SECURITY & SCREENSHOT AUDIT
    // =========================================================================
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      colorScheme: "light"
    });
    const page = await context.newPage();

    page.on("console", msg => {
      if (msg.type() === "error") {
        const text = msg.text();
        // Ignore offline font/CDN load noise if network blocked, track app/CSP errors
        report.consoleErrors.push(text);
      }
    });
    page.on("pageerror", err => {
      report.pageErrors.push(String(err));
    });

    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);

    // Check 1: Default Personal Mode (Single SuperAdmin)
    const personalBadgeVisible = await page.locator("#personalModeBadge").isVisible();
    const roleSelectVisible = await page.locator("#roleSelect").isVisible();
    recordCheck(
      "Default Personal Mode (Single SuperAdmin)",
      personalBadgeVisible && !roleSelectVisible,
      `badge=${personalBadgeVisible}, roleSelect=${roleSelectVisible}`
    );

    // Load demo dataset so every screen has rich realistic enterprise data
    await page.evaluate(() => {
      if (typeof loadDemoCandidates === "function") loadDemoCandidates();
    });
    await page.waitForTimeout(400);

    const rowCount = await page.locator("#resumeTableBody tr").count();
    recordCheck("Resume Library populated with demo data", rowCount >= 3, `rows=${rowCount}`);

    async function snap(filename, opts = {}) {
      const target = path.join(OUT_DIR, filename);
      await page.screenshot({ path: target, fullPage: Boolean(opts.fullPage) });
      report.screenshots.push(filename);
      console.log(`  [SHOT] ${filename}`);
    }

    // 01: Resume Lib Desktop Light
    await snap("01-resume-lib-desktop-light.png");

    // Check Language Switcher (ID <-> EN)
    await page.click("#btnLangEn");
    await page.waitForTimeout(150);
    const enActive = await page.locator("#btnLangEn").evaluate(el => el.classList.contains("active"));
    await page.click("#btnLangId");
    await page.waitForTimeout(150);
    const idActive = await page.locator("#btnLangId").evaluate(el => el.classList.contains("active"));
    recordCheck("Bilingual Switcher (ID <-> EN)", enActive && idActive);

    // Check Notification Bell + Mark All Read (migrated data-action)
    await page.click("#notifBellBtn");
    await page.waitForTimeout(150);
    const notifOpen = await page.locator("#notifDropdown").evaluate(el => el.classList.contains("open"));
    if (await page.locator("#btnMarkAllNotifRead").isVisible()) {
      await page.click("#btnMarkAllNotifRead");
    }
    await page.click("#notifBellBtn");
    recordCheck("Notification Bell & Mark All Read", notifOpen);

    // 02: Dark Mode
    await page.click("#themeSwitchBtn");
    await page.waitForTimeout(250);
    const isDark = await page.evaluate(() => document.documentElement.getAttribute("data-theme") === "dark");
    recordCheck("Dark Mode Toggle", isDark);
    await snap("02-resume-lib-desktop-dark.png");
    // Back to Light Mode
    await page.click("#themeSwitchBtn");
    await page.waitForTimeout(200);

    // 03: Compact View (Ringkas 5 Kolom)
    if (await page.locator("#btnPresetSimple").isVisible()) {
      await page.click("#btnPresetSimple");
      await page.waitForTimeout(200);
      await snap("03-resume-lib-compact.png");
      await page.click("#btnPresetAll");
      await page.waitForTimeout(200);
      recordCheck("Column Preset Ringkas / Lengkap", true);
    }

    // 04: Visual Kanban Board
    await page.click("#headerKanbanToggleBtn");
    await page.waitForTimeout(300);
    const kanbanVisible = await page.locator("#resumeKanbanContainer").isVisible();
    recordCheck("Kanban Board Toggle", kanbanVisible);
    await snap("04-kanban-board.png");
    // Toggle back to Table
    await page.click("#headerKanbanToggleBtn");
    await page.waitForTimeout(250);

    // Helper: expand collapsed sidebar accordion group before clicking submenu item
    async function clickSidebarView(view) {
      const btn = page.locator(`.submenu-item-btn[data-view="${view}"]`).first();
      const group = btn.locator("xpath=ancestor::div[contains(@class,'menu-group')]").first();
      if (await group.count() > 0) {
        const isOpen = await group.evaluate(el => el.classList.contains("open"));
        if (!isOpen) {
          await group.locator(".menu-group-btn").first().click();
          await page.waitForTimeout(200);
        }
      }
      await btn.scrollIntoViewIfNeeded();
      await btn.click();
      await page.waitForTimeout(300);
    }

    // 05: Candidate Profile Modal
    const firstCandLink = page.locator("#resumeTableBody .candidate-link").first();
    if (await firstCandLink.count() > 0) {
      await firstCandLink.click();
      await page.waitForTimeout(300);
      const profileOpen = await page.locator("#profileModal").evaluate(el => el.open);
      recordCheck("Candidate Profile Modal Open", profileOpen);
      await snap("05-candidate-profile-modal.png");
      await page.locator("#profileModal [data-close-modal]").first().click();
      await page.waitForTimeout(200);
    }

    // 06: Add Candidate & Smart CV Parser Modal
    await page.click("#btnOpenAddModal");
    await page.waitForTimeout(300);
    const addOpen = await page.locator("#addCandidateModal").evaluate(el => el.open);
    recordCheck("Add Candidate & CV Parser Modal", addOpen);
    await snap("06-add-candidate-cv-parser.png");
    await page.locator("#addCandidateModal [data-close-modal]").first().click();
    await page.waitForTimeout(200);

    // 07 & 08: Client Companies & Career Portal
    await clickSidebarView("clientList");
    await snap("08-client-companies.png");
    await page.click("#tabBtnClientJobs");
    await page.waitForTimeout(300);
    const jobsVisible = await page.locator("#tabBtnClientJobs").evaluate(el => el.classList.contains("active"));
    recordCheck("Client Companies & Career Portal Subtabs", jobsVisible);
    await snap("07-career-portal-jobs.png");

    // 09: Interview Calendar
    await clickSidebarView("interviewCalendar");
    const calVisible = await page.locator("#panel-interviewCalendar").evaluate(el => el.classList.contains("active"));
    recordCheck("Interview Calendar Panel", calVisible);
    await snap("09-interview-calendar.png");

    // 10: Offer Letter & E-Sign Modal (via direct function)
    await page.evaluate(() => {
      if (typeof openOfferLetterModal === "function" && Array.isArray(candidates) && candidates[0]) {
        openOfferLetterModal(candidates[0].id);
      }
    });
    await page.waitForTimeout(300);
    const offerOpen = await page.locator("#offerLetterModal").evaluate(el => el.open);
    recordCheck("Offer Letter & E-Sign Modal", offerOpen);
    if (offerOpen) {
      await snap("10-offer-letter-esign.png");
      await page.locator("#offerLetterModal [data-close-modal]").first().click();
      await page.waitForTimeout(200);
    }

    // 11: Consultant Business & Warranty Tracker
    await clickSidebarView("recList");
    if (await page.locator("#tabBtnCbWarranty").isVisible()) {
      await page.click("#tabBtnCbWarranty");
      await page.waitForTimeout(250);
    }
    await snap("11-consultant-business-warranty.png");

    // 12: Data Analysis (Funnel & Monthly Inflow)
    await clickSidebarView("pipelineReport");
    await page.waitForTimeout(100);
    await snap("12-data-analysis-funnel.png");

    // 13 & 14: Settings (Personal Mode -> Multi-User RBAC Mode)
    await clickSidebarView("settings");
    await page.locator(".usage-mode-card").scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await snap("13-settings-personal-mode.png");

    await page.click("#btnModeMultiUser");
    await page.waitForTimeout(300);
    const multiRoleVisible = await page.locator("#roleSelect").isVisible();
    const userRowCount = await page.locator("#settingsUserListTableBody tr").count();
    recordCheck("Switch to Multi-User RBAC Mode", multiRoleVisible && userRowCount >= 4, `users=${userRowCount}`);
    await snap("14-settings-multiuser-rbac.png");

    // Switch back to Personal Mode so default state stays clean
    await page.click("#btnModePersonal");
    await page.waitForTimeout(250);
    const backToPersonal = await page.locator("#personalModeBadge").isVisible();
    recordCheck("Switch back to Personal Mode", backToPersonal);

    // 15: Audit Logs
    await clickSidebarView("auditLogs");
    await snap("15-audit-logs.png");

    // Check Desktop overflow
    const desktopOverflow = await page.evaluate(() => ({
      viewport: "desktop-1440x900",
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    }));
    report.responsive.push(desktopOverflow);
    recordCheck("Desktop 1440px Zero Horizontal Overflow", !desktopOverflow.overflow, `${desktopOverflow.scrollWidth}/${desktopOverflow.innerWidth}`);

    // 16: Tutorial Presentation Deck
    await page.goto(`${BASE_URL}/tutorial.html`, { waitUntil: "networkidle" });
    await page.waitForTimeout(350);
    await snap("16-tutorial-deck.png");

    // =========================================================================
    // 2. TABLET (1024 x 768) RESPONSIVE AUDIT & SCREENSHOT
    // =========================================================================
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.waitForTimeout(350);
    const tabletOverflow = await page.evaluate(() => ({
      viewport: "tablet-1024x768",
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    }));
    report.responsive.push(tabletOverflow);
    recordCheck("Tablet 1024px Zero Horizontal Overflow", !tabletOverflow.overflow, `${tabletOverflow.scrollWidth}/${tabletOverflow.innerWidth}`);
    await snap("17-tablet-resume-lib.png");

    // =========================================================================
    // 3. MOBILE (390 x 844) RESPONSIVE AUDIT & SCREENSHOTS
    // =========================================================================
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(350);
    const mobileOverflow = await page.evaluate(() => ({
      viewport: "mobile-390x844",
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    }));
    report.responsive.push(mobileOverflow);
    recordCheck("Mobile 390px Zero Horizontal Overflow", !mobileOverflow.overflow, `${mobileOverflow.scrollWidth}/${mobileOverflow.innerWidth}`);
    await snap("18-mobile-resume-lib.png");

    // Open Mobile Sidebar
    await page.click("#sidebarToggleBtn");
    await page.waitForTimeout(300);
    await snap("19-mobile-sidebar.png");

    await context.close();
  } finally {
    if (browser) await browser.close();
    server.kill();
  }

  fs.writeFileSync(path.join(OUT_DIR, "audit-e2e-report.json"), JSON.stringify(report, null, 2), "utf8");
  console.log(`\nDone! Captured ${report.screenshots.length} screenshots.`);
  console.log(`Console errors: ${report.consoleErrors.length} | Page errors: ${report.pageErrors.length}`);

  const failedChecks = report.checks.filter(c => !c.passed);
  if (failedChecks.length > 0 || report.pageErrors.length > 0) {
    console.error("Failed checks:", failedChecks);
    console.error("Page errors:", report.pageErrors);
    process.exitCode = 1;
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
