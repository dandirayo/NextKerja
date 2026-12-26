/**
 * NextKerja Login Page Controller (CSP-Strict, Zero Inline Scripts)
 * Starts in Light Mode by default with optional Light/Dark toggle synced to main app.
 */
(function () {
  const form = document.getElementById("loginForm");
  const usernameInput = document.getElementById("username");
  const passwordInput = document.getElementById("password");
  const rememberInput = document.getElementById("rememberMe");
  const submitBtn = document.getElementById("loginSubmitBtn");
  const errorBox = document.getElementById("loginError");
  const toggleBtn = document.getElementById("togglePwdBtn");
  const themeBtn = document.getElementById("loginThemeToggleBtn");
  const iconSun = document.getElementById("loginThemeIconSun");
  const iconMoon = document.getElementById("loginThemeIconMoon");
  const themeLabel = document.getElementById("loginThemeLabel");

  function syncThemeUI(theme) {
    const isDark = theme === "dark";
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.content = isDark ? "dark" : "light";
    if (iconSun) iconSun.style.display = isDark ? "none" : "";
    if (iconMoon) iconMoon.style.display = isDark ? "" : "none";
    if (themeLabel) themeLabel.textContent = isDark ? "Dark" : "Light";
  }

  // Initialize theme (defaults to light unless user previously toggled dark)
  try {
    const saved = localStorage.getItem("color-scheme");
    syncThemeUI(saved === "dark" ? "dark" : "light");
  } catch (_) {
    syncThemeUI("light");
  }

  themeBtn?.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "light";
    const next = current === "dark" ? "light" : "dark";
    try { localStorage.setItem("color-scheme", next); } catch (_) {}
    syncThemeUI(next);
  });

  function showError(msg) {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.classList.add("show");
  }

  function clearError() {
    if (!errorBox) return;
    errorBox.textContent = "";
    errorBox.classList.remove("show");
  }

  // If already logged in, redirect straight to workspace
  fetch("/api/auth/me", { credentials: "same-origin" })
    .then(r => { if (r.ok) window.location.replace("/"); })
    .catch(() => {});

  toggleBtn?.addEventListener("click", () => {
    if (!passwordInput) return;
    passwordInput.type = passwordInput.type === "password" ? "text" : "password";
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearError();
    const username = (usernameInput?.value || "").trim();
    const password = passwordInput?.value || "";
    const remember = Boolean(rememberInput?.checked);

    if (!username || !password) {
      showError("Username dan password wajib diisi.");
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Memverifikasi...";
    }

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username, password, remember })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        showError(data.error || "Username atau password salah.");
        return;
      }
      window.location.replace("/");
    } catch (_) {
      showError("Gagal terhubung ke server. Coba lagi.");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Masuk ke Workspace";
      }
    }
  });
})();
