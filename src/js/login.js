/**
 * NextKerja Login Page Controller (CSP-Strict, Zero Inline Scripts)
 */
(function () {
  const form = document.getElementById("loginForm");
  const usernameInput = document.getElementById("username");
  const passwordInput = document.getElementById("password");
  const rememberInput = document.getElementById("rememberMe");
  const submitBtn = document.getElementById("loginSubmitBtn");
  const errorBox = document.getElementById("loginError");
  const toggleBtn = document.getElementById("togglePwdBtn");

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
