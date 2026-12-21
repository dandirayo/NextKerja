/**
 * NextKerja - Core Sanitizers, IndexedDB File Store, Blob Helpers & Custom Dialogs
 * Loaded as classic <script defer> before app.js for offline file:// compatibility.
 */

function formatTimestamp(d) {
  const pad = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function triggerBlobDownload(blob, filename) {
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function generateUniqueCandidateId() {
  let maxNum = 1000;
  (candidates || []).forEach(c => {
    const m = String(c.id || "").match(/CND-(\d+)/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    }
  });
  return `CND-${maxNum + 1}`;
}

function generateUniqueJobId() {
  let maxNum = 10;
  (openJobs || []).forEach(j => {
    const m = String(j.id || "").match(/JOB-(\d+)/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    }
  });
  return `JOB-${String(maxNum + 1).padStart(2, "0")}`;
}

function isValidIsoDateString(val) {
  if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(String(val).trim())) return false;
  const [y, m, d] = String(val).trim().split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && (dt.getUTCMonth() + 1) === m && dt.getUTCDate() === d;
}

function isSupportedCvFile(fileName) {
  return /\.(pdf|docx|doc|txt|md|rtf)$/i.test(String(fileName || "").trim());
}

function isSafePdfDataUrl(url) {
  return /^data:application\/pdf(?:;[a-z0-9._+-]+=[^,;]+)*;base64,[A-Za-z0-9+/=\s]+$/i.test(String(url || "").trim());
}

function isSafeCvDataUrl(url) {
  return /^data:(?:application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|text\/plain|text\/markdown|application\/rtf|text\/rtf|application\/octet-stream)(?:;[a-z0-9._+-]+=[^,;]+)*;base64,[A-Za-z0-9+/=\s]+$/i.test(String(url || "").trim());
}

/**
 * ====================================================================
 * FORM VALIDATION & INPUT SANITIZATION HELPERS
 * ====================================================================
 */
function sanitizePhoneInput(val) {
  const raw = String(val || "");
  const hasLeadingPlus = raw.trimStart().startsWith("+");
  const cleaned = raw.replace(/[^0-9\s\-]/g, "");
  return (hasLeadingPlus ? "+" : "") + cleaned;
}

function isValidPhoneNumber(val) {
  const digits = String(val || "").replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15;
}

function formatRupiahDigits(val) {
  const digits = String(val || "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function parseRupiahDigits(val) {
  const digits = String(val || "").replace(/\D/g, "");
  return digits ? parseInt(digits, 10) : 0;
}

function formatSalaryRangeDisplay(minNum, maxNum) {
  if (minNum > 0 && maxNum > 0) {
    return `IDR ${formatRupiahDigits(minNum)} - ${formatRupiahDigits(maxNum)}`;
  }
  if (minNum > 0) {
    return `IDR ${formatRupiahDigits(minNum)}+`;
  }
  if (maxNum > 0) {
    return `Up to IDR ${formatRupiahDigits(maxNum)}`;
  }
  return "Competitive";
}

function parseSalaryRangeToMinMax(str) {
  if (!str) return { min: "", max: "" };
  const s = String(str).trim();
  const parts = s.split(/\s*(?:-|–|—|to|s\/d)\s*/i);
  const extractAmount = (token) => {
    if (!token) return 0;
    const mMatch = token.match(/(\d+(?:[.,]\d+)?)\s*(?:m|jt|juta)\b/i);
    if (mMatch) {
      return Math.round(parseFloat(mMatch[1].replace(",", ".")) * 1000000);
    }
    const digits = token.replace(/\D/g, "");
    return digits ? parseInt(digits, 10) : 0;
  };
  const minVal = extractAmount(parts[0]);
  const maxVal = parts.length > 1 ? extractAmount(parts[1]) : 0;
  return {
    min: minVal > 0 ? formatRupiahDigits(minVal) : "",
    max: maxVal > 0 ? formatRupiahDigits(maxVal) : ""
  };
}

function isValidEmailAddress(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "").trim());
}

function isValidHttpUrl(url) {
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(String(url || "").trim());
}

function isValidPersonName(name) {
  const trimmed = String(name || "").trim();
  return trimmed.length >= 2 && /[A-Za-z\u00C0-\u024F]/.test(trimmed);
}

function isValidBirthDateRange(dateStr) {
  if (!isValidIsoDateString(dateStr)) return false;
  const age = calculateAge(dateStr);
  return age !== null && age >= 17 && age <= 75;
}

/**
 * Helper: Read a browser File object as a Base64 Data URL
 */
function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * Helper: Convert a Base64 Data URL into a binary Blob
 */
function dataUrlToBlob(dataUrl) {
  if (!dataUrl || typeof dataUrl !== "string") return null;
  const parts = dataUrl.split(",");
  if (parts.length < 2) return null;
  const mime = parts[0].match(/:(.*?);/)?.[1] || "application/octet-stream";
  try {
    const bstr = atob(parts[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
  } catch (e) {
    return null;
  }
}

/**
 * IndexedDB Safe Binary Store for Original CV Documents (.pdf, .docx, .doc, .txt)
 * Prevents localStorage QuotaExceededError when uploading large CV files.
 */
const CvFileDB = {
  dbName: "NextKerjaFileDB",
  storeName: "cvFiles",
  _dbPromise: null,

  async getDB() {
    if (typeof indexedDB === "undefined") return null;
    if (this._dbPromise) return this._dbPromise;

    this._dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(this.dbName, 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(this.storeName)) {
            db.createObjectStore(this.storeName);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onblocked = () => {
          console.warn("IndexedDB open blocked by another connection");
          resolve(null);
        };
        req.onerror = (err) => {
          console.warn("IndexedDB open error:", err);
          this._dbPromise = null;
          resolve(null);
        };
      } catch (err) {
        console.warn("IndexedDB not supported or disabled:", err);
        resolve(null);
      }
    });

    return this._dbPromise;
  },

  async saveFile(key, dataUrl) {
    if (!key || !dataUrl) return false;
    try {
      const db = await this.getDB();
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(this.storeName, "readwrite");
          const store = tx.objectStore(this.storeName);
          store.put(dataUrl, key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
          tx.onabort = () => resolve(false);
        } catch (e) {
          resolve(false);
        }
      });
    } catch (e) {
      return false;
    }
  },

  async getFile(key) {
    if (!key) return null;
    try {
      const db = await this.getDB();
      if (!db) return null;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(this.storeName, "readonly");
          const store = tx.objectStore(this.storeName);
          const req = store.get(key);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
          tx.onabort = () => resolve(null);
        } catch (e) {
          resolve(null);
        }
      });
    } catch (e) {
      return null;
    }
  },

  async deleteFile(key) {
    if (!key) return false;
    try {
      const db = await this.getDB();
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(this.storeName, "readwrite");
          tx.objectStore(this.storeName).delete(key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
          tx.onabort = () => resolve(false);
        } catch (e) {
          resolve(false);
        }
      });
    } catch (e) {
      return false;
    }
  }
};

/**
 * ====================================================================
 * IN-APP GLASSMORPHISM PROMPT DIALOGS (Custom Confirm & Alert)
 * Replaces native browser alert() and confirm() with centered frosted-glass popups.
 * ====================================================================
 */
function getPromptIconSvg(type) {
  if (type === "danger") {
    return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>`;
  } else if (type === "warning") {
    return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
  } else if (type === "success") {
    return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
  } else {
    // info
    return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
  }
}

function closeDialogSmooth(dialog) {
  if (!dialog) return;
  if (dialog._closeTimer) {
    clearTimeout(dialog._closeTimer);
    dialog._closeTimer = null;
  }
  if (!dialog.open) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    dialog.removeAttribute("data-closing");
    dialog.close();
    return;
  }
  dialog.setAttribute("data-closing", "true");
  dialog._closeTimer = setTimeout(() => {
    dialog._closeTimer = null;
    dialog.removeAttribute("data-closing");
    if (dialog.open) {
      dialog.close();
    }
  }, 180);
}

function cancelPendingDialogClose(dialog) {
  if (!dialog) return;
  if (dialog._closeTimer) {
    clearTimeout(dialog._closeTimer);
    dialog._closeTimer = null;
  }
  dialog.removeAttribute("data-closing");
}

function showConfirmDialog({
  title = t("confirmAction"),
  message = t("confirmProceedMsg"),
  confirmText = t("btnConfirm"),
  cancelText = t("btnCancel"),
  type = "danger"
} = {}) {
  return new Promise(resolve => {
    const dialog = document.getElementById("customPromptModal");
    if (!dialog) {
      return resolve(false);
    }
    cancelPendingDialogClose(dialog);
    const previousFocus = document.activeElement;
    const titleEl = document.getElementById("customPromptTitle");
    const msgEl = document.getElementById("customPromptMessage");
    const fieldsEl = document.getElementById("customPromptFields");
    const iconEl = document.getElementById("customPromptIcon");
    const btnCancel = document.getElementById("btnCustomPromptCancel");
    const btnConfirm = document.getElementById("btnCustomPromptConfirm");

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;
    if (fieldsEl) {
      fieldsEl.innerHTML = "";
      fieldsEl.style.display = "none";
    }
    if (iconEl) {
      iconEl.className = `custom-prompt-icon ${type}`;
      iconEl.innerHTML = getPromptIconSvg(type);
    }

    if (btnCancel) {
      btnCancel.style.display = "inline-flex";
      btnCancel.textContent = cancelText;
    }
    if (btnConfirm) {
      btnConfirm.textContent = confirmText;
      btnConfirm.className = type === "danger" ? "btn-solid btn-danger" : "btn-solid";
    }

    let settled = false;
    const cleanup = () => {
      dialog.removeEventListener("close", onClose);
      if (btnCancel) btnCancel.onclick = null;
      if (btnConfirm) btnConfirm.onclick = null;
      if (previousFocus && typeof previousFocus.focus === "function") {
        setTimeout(() => previousFocus.focus(), 190);
      }
    };

    const onClose = () => {
      cleanup();
      if (!settled) {
        settled = true;
        resolve(false);
      }
    };

    if (btnCancel) {
      btnCancel.onclick = () => {
        if (!settled) {
          settled = true;
          cleanup();
          closeDialogSmooth(dialog);
          resolve(false);
        }
      };
    }

    if (btnConfirm) {
      btnConfirm.onclick = () => {
        if (!settled) {
          settled = true;
          cleanup();
          closeDialogSmooth(dialog);
          resolve(true);
        }
      };
    }

    dialog.addEventListener("close", onClose, { once: true });
    try {
      dialog.showModal();
    } catch (e) {
      dialog.close();
      dialog.showModal();
    }
    setTimeout(() => {
      (type === "danger" ? btnCancel : btnConfirm)?.focus();
    }, 30);
  });
}

function showAlertDialog({
  title = t("alertNotification"),
  message = "",
  okText = t("btnUnderstood"),
  type = "info"
} = {}) {
  return new Promise(resolve => {
    const dialog = document.getElementById("customPromptModal");
    if (!dialog) {
      return resolve();
    }
    cancelPendingDialogClose(dialog);
    const previousFocus = document.activeElement;
    const titleEl = document.getElementById("customPromptTitle");
    const msgEl = document.getElementById("customPromptMessage");
    const fieldsEl = document.getElementById("customPromptFields");
    const iconEl = document.getElementById("customPromptIcon");
    const btnCancel = document.getElementById("btnCustomPromptCancel");
    const btnConfirm = document.getElementById("btnCustomPromptConfirm");

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;
    if (fieldsEl) {
      fieldsEl.innerHTML = "";
      fieldsEl.style.display = "none";
    }
    if (iconEl) {
      iconEl.className = `custom-prompt-icon ${type}`;
      iconEl.innerHTML = getPromptIconSvg(type);
    }

    if (btnCancel) {
      btnCancel.style.display = "none";
      btnCancel.onclick = null;
    }
    if (btnConfirm) {
      btnConfirm.textContent = okText;
      btnConfirm.className = type === "danger" ? "btn-solid btn-danger" : "btn-solid";
    }

    let settled = false;
    const cleanup = () => {
      dialog.removeEventListener("close", onClose);
      if (btnCancel) btnCancel.onclick = null;
      if (btnConfirm) btnConfirm.onclick = null;
      if (previousFocus && typeof previousFocus.focus === "function") {
        setTimeout(() => previousFocus.focus(), 190);
      }
    };

    const onClose = () => {
      cleanup();
      if (!settled) {
        settled = true;
        resolve();
      }
    };

    if (btnConfirm) {
      btnConfirm.onclick = () => {
        if (!settled) {
          settled = true;
          cleanup();
          closeDialogSmooth(dialog);
          resolve();
        }
      };
    }

    dialog.addEventListener("close", onClose, { once: true });
    try {
      dialog.showModal();
    } catch (e) {
      dialog.close();
      dialog.showModal();
    }
    setTimeout(() => btnConfirm?.focus(), 30);
  });
}

function showInputDialog({
  title = t("confirmAction"),
  message = "",
  fields = [],
  confirmText = t("btnConfirm"),
  cancelText = t("btnCancel"),
  type = "info"
} = {}) {
  return new Promise(resolve => {
    const dialog = document.getElementById("customPromptModal");
    if (!dialog) {
      return resolve(null);
    }
    cancelPendingDialogClose(dialog);
    const previousFocus = document.activeElement;
    const titleEl = document.getElementById("customPromptTitle");
    const msgEl = document.getElementById("customPromptMessage");
    const fieldsEl = document.getElementById("customPromptFields");
    const iconEl = document.getElementById("customPromptIcon");
    const btnCancel = document.getElementById("btnCustomPromptCancel");
    const btnConfirm = document.getElementById("btnCustomPromptConfirm");

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;
    if (iconEl) {
      iconEl.className = `custom-prompt-icon ${type}`;
      iconEl.innerHTML = getPromptIconSvg(type);
    }

    if (fieldsEl) {
      fieldsEl.style.display = "flex";
      fieldsEl.innerHTML = fields.map((fld, idx) => {
        const safeName = String(fld.name || `field_${idx}`).replace(/[^a-zA-Z0-9_-]/g, "_");
        const inputId = `customPromptField_${idx}_${safeName}`;
        const labelHtml = fld.label ? `<label for="${inputId}" class="custom-prompt-field-label">${escapeHtml(fld.label)}</label>` : "";
        let controlHtml = "";
        if (fld.type === "select") {
          const opts = (fld.options || []).map(opt => {
            const val = typeof opt === "object" ? opt.value : opt;
            const lbl = typeof opt === "object" ? opt.label : opt;
            const sel = String(val) === String(fld.value ?? "") ? "selected" : "";
            return `<option value="${escapeHtml(val)}" ${sel}>${escapeHtml(lbl)}</option>`;
          }).join("");
          controlHtml = `<select id="${inputId}" data-field-name="${escapeHtml(fld.name)}" class="ctrl-select custom-prompt-input">${opts}</select>`;
        } else if (fld.type === "textarea") {
          controlHtml = `<textarea id="${inputId}" data-field-name="${escapeHtml(fld.name)}" class="custom-prompt-textarea" rows="${fld.rows || 3}" placeholder="${escapeHtml(fld.placeholder || "")}">${escapeHtml(fld.value || "")}</textarea>`;
        } else {
          const inputType = fld.type || "text";
          controlHtml = `<input type="${escapeHtml(inputType)}" id="${inputId}" data-field-name="${escapeHtml(fld.name)}" class="ctrl-input custom-prompt-input" value="${escapeHtml(fld.value || "")}" placeholder="${escapeHtml(fld.placeholder || "")}">`;
        }
        return `<div class="custom-prompt-field-item">${labelHtml}${controlHtml}</div>`;
      }).join("") + `<div id="customPromptFieldError" class="custom-prompt-field-error" role="alert" aria-live="assertive" style="display:none;"></div>`;
    }

    if (btnCancel) {
      btnCancel.style.display = "inline-flex";
      btnCancel.textContent = cancelText;
    }
    if (btnConfirm) {
      btnConfirm.textContent = confirmText;
      btnConfirm.className = type === "danger" ? "btn-solid btn-danger" : "btn-solid";
    }

    let settled = false;
    const cleanup = () => {
      dialog.removeEventListener("close", onClose);
      if (btnCancel) btnCancel.onclick = null;
      if (btnConfirm) btnConfirm.onclick = null;
      if (fieldsEl) {
        fieldsEl.innerHTML = "";
        fieldsEl.style.display = "none";
      }
      if (previousFocus && typeof previousFocus.focus === "function") {
        setTimeout(() => previousFocus.focus(), 190);
      }
    };

    const onClose = () => {
      cleanup();
      if (!settled) {
        settled = true;
        resolve(null);
      }
    };

    const submitValues = () => {
      if (settled) return;
      const values = {};
      const errEl = document.getElementById("customPromptFieldError");
      const allFieldEls = Array.from(fieldsEl?.querySelectorAll("[data-field-name]") || []);
      for (const fld of fields) {
        const el = allFieldEls.find(node => node.getAttribute("data-field-name") === String(fld.name));
        const rawVal = el ? el.value : "";
        const val = typeof rawVal === "string" ? rawVal.trim() : "";
        if (fld.required && !val) {
          if (errEl) {
            errEl.textContent = fld.requiredMessage || t("alertReasonRequired");
            errEl.style.display = "block";
          }
          el?.focus();
          return;
        }
        if (typeof fld.validate === "function") {
          const errMsg = fld.validate(val);
          if (errMsg) {
            if (errEl) {
              errEl.textContent = errMsg;
              errEl.style.display = "block";
            }
            el?.focus();
            return;
          }
        }
        values[fld.name] = val;
      }
      settled = true;
      cleanup();
      closeDialogSmooth(dialog);
      resolve(values);
    };

    if (btnCancel) {
      btnCancel.onclick = () => {
        if (!settled) {
          settled = true;
          cleanup();
          closeDialogSmooth(dialog);
          resolve(null);
        }
      };
    }

    if (btnConfirm) {
      btnConfirm.onclick = submitValues;
    }

    fieldsEl?.querySelectorAll("input").forEach(inp => {
      inp.addEventListener("keydown", ev => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          submitValues();
        }
      });
    });

    dialog.addEventListener("close", onClose, { once: true });
    try {
      dialog.showModal();
    } catch (e) {
      dialog.close();
      dialog.showModal();
    }
    setTimeout(() => {
      const firstInput = fieldsEl?.querySelector("input, textarea, select");
      firstInput?.focus();
    }, 30);
  });
}

// Global window.alert override so that all browser alert() calls turn into centered blur modals
window.alert = function (message) {
  showAlertDialog({
    title: t("alertNotification"),
    message: String(message || ""),
    type: "info",
    okText: t("btnUnderstood")
  });
};

window.showConfirmDialog = showConfirmDialog;
window.showAlertDialog = showAlertDialog;
window.showInputDialog = showInputDialog;

window.CvFileDB = CvFileDB;
