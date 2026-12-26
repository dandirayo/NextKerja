/**
 * NextKerja VPS PostgreSQL + Google Drive Auto-Sync & Auth Guard Adapter
 * - Active automatically when hosted on VPS with /api/health (e.g. https://nextkerja.my.id)
 * - Redirects unauthenticated visitors to /login when server authRequired === true
 * - Silently stays in 100% Offline-First mode on file:// or static GitHub Pages
 */
(function () {
  if (location.protocol !== "http:" && location.protocol !== "https:") return;

  const LS_TO_API_KEY = {
    nextkerja_candidates_v2: "candidates",
    nextkerja_users_v2: "users",
    nextkerja_active_user_v2: "active_user",
    nextkerja_notifications_v2: "notifications",
    nextkerja_master_companies_v2: "master_companies",
    nextkerja_master_positions_v2: "master_positions",
    nextkerja_master_languages_v2: "master_languages",
    nextkerja_master_countries_v2: "master_countries",
    nextkerja_open_jobs_v2: "open_jobs",
    nextkerja_interviews_v2: "interviews",
    nextkerja_settings_v2: "system_settings",
    nextkerja_audit_logs_v2: "audit_logs",
    nextkerja_visible_cols_v2: "visible_cols",
    nextkerja_lang_v2: "lang"
  };

  const API_TO_LS_KEY = Object.fromEntries(
    Object.entries(LS_TO_API_KEY).map(([lsKey, apiKey]) => [apiKey, lsKey])
  );

  let vpsActive = false;
  let hydrating = false;
  const pendingTimers = new Map();

  function pushStateKey(apiKey, rawVal) {
    if (!vpsActive || hydrating) return;
    if (pendingTimers.has(apiKey)) clearTimeout(pendingTimers.get(apiKey));
    pendingTimers.set(apiKey, setTimeout(() => {
      pendingTimers.delete(apiKey);
      let payload = rawVal;
      try {
        payload = JSON.parse(rawVal);
      } catch (_) {}
      fetch(`/api/state/${encodeURIComponent(apiKey)}`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload })
      }).then(r => {
        if (r.status === 401) window.location.replace("/login");
      }).catch(() => {});
    }, 300));
  }

  function hookLocalStorage() {
    const origSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      origSetItem.call(this, key, value);
      if (this === window.localStorage && LS_TO_API_KEY[key]) {
        pushStateKey(LS_TO_API_KEY[key], value);
      }
    };
  }

  function hookCvFileDB() {
    if (typeof window.CvFileDB === "undefined") return;
    const origSave = window.CvFileDB.save?.bind(window.CvFileDB);
    const origGet = window.CvFileDB.get?.bind(window.CvFileDB);
    const origDelete = window.CvFileDB.delete?.bind(window.CvFileDB);

    if (origSave) {
      window.CvFileDB.save = async function (fileKey, dataUrl, meta = {}) {
        const res = await origSave(fileKey, dataUrl);
        if (vpsActive && typeof dataUrl === "string" && dataUrl.startsWith("data:")) {
          fetch("/api/cv", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              fileKey,
              fileName: meta.fileName || `${fileKey}.pdf`,
              candidateId: meta.candidateId || null,
              dataUrl
            })
          }).catch(() => {});
        }
        return res;
      };
    }

    if (origGet) {
      window.CvFileDB.get = async function (fileKey) {
        const localData = await origGet(fileKey);
        if (localData || !vpsActive || !fileKey) return localData;
        try {
          const resp = await fetch(`/api/cv/${encodeURIComponent(fileKey)}`, { credentials: "same-origin" });
          if (!resp.ok) return null;
          const blob = await resp.blob();
          return await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result || null);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
          });
        } catch (_) {
          return null;
        }
      };
    }

    if (origDelete) {
      window.CvFileDB.delete = async function (fileKey) {
        const res = await origDelete(fileKey);
        if (vpsActive && fileKey) {
          fetch(`/api/cv/${encodeURIComponent(fileKey)}`, {
            method: "DELETE",
            credentials: "same-origin"
          }).catch(() => {});
        }
        return res;
      };
    }
  }

  function setupLogoutButton() {
    const btn = document.getElementById("btnVpsLogout");
    if (!btn) return;
    btn.style.display = "inline-flex";
    if (!btn.dataset.logoutBound) {
      btn.dataset.logoutBound = "1";
      btn.addEventListener("click", async () => {
        try {
          await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        } catch (_) {}
        window.location.replace("/login");
      });
    }
  }

  async function initVpsSync() {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 1800);
      const res = await fetch("/api/health", { signal: ctrl.signal, credentials: "same-origin" });
      clearTimeout(timer);
      if (!res.ok) return;
      const health = await res.json();
      if (!health || !health.ok) return;

      // Rewrite .html links to clean production URLs on VPS
      document.querySelectorAll('a[href="./tutorial.html"], a[href="/tutorial.html"]').forEach(a => {
        a.setAttribute("href", "/tutorial");
      });

      // Enforce login when server auth is enabled
      if (health.authRequired) {
        const meRes = await fetch("/api/auth/me", { credentials: "same-origin" });
        if (!meRes.ok) {
          window.location.replace("/login");
          return;
        }
        setupLogoutButton();
      }

      vpsActive = true;
      window.NEXTKERJA_VPS_ACTIVE = true;
      window.NEXTKERJA_STORAGE_MODE = health.storage?.provider || "local-fallback";

      hookLocalStorage();
      hookCvFileDB();

      const stateRes = await fetch("/api/state", { credentials: "same-origin" });
      if (stateRes.status === 401) {
        window.location.replace("/login");
        return;
      }
      if (stateRes.ok) {
        const json = await stateRes.json();
        if (json && json.ok && json.state && Object.keys(json.state).length > 0) {
          hydrating = true;
          try {
            for (const [apiKey, payload] of Object.entries(json.state)) {
              const lsKey = API_TO_LS_KEY[apiKey];
              if (!lsKey) continue;
              const strVal = typeof payload === "string" ? payload : JSON.stringify(payload);
              window.localStorage.setItem(lsKey, strVal);
            }
          } finally {
            hydrating = false;
          }
          window.dispatchEvent(new CustomEvent("nextkerja:vps-hydrated", { detail: health }));
        }
      }
    } catch (_) {
      // Offline / static host — stay silently in Offline-First mode
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initVpsSync);
  } else {
    initVpsSync();
  }
})();
