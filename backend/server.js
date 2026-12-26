/**
 * NextKerja VPS Production Backend API
 * - Server-Side Session Authentication (scrypt + HttpOnly Secure Cookie + Rate Limit)
 * - Full PostgreSQL JSONB + CV Metadata Persistence
 * - Private Google Drive CV Storage Proxy (with automatic local VPS fallback)
 */
const express = require("express");
const { Pool } = require("pg");
const multer = require("multer");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const {
  getStorageStatus,
  uploadCvBinary,
  getCvReadStream,
  deleteCvBinary
} = require("./gdrive");

const PORT = parseInt(process.env.PORT || "8096", 10);
const MAX_CV_BYTES = 15 * 1024 * 1024; // 15 MB
const SESSION_COOKIE = "nk_session";
const SESSION_TTL_SHORT_MS = 12 * 60 * 60 * 1000; // 12 hours
const SESSION_TTL_LONG_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const AUTH_USERNAME = (process.env.AUTH_USERNAME || "").trim();
const AUTH_PASSWORD_HASH = (process.env.AUTH_PASSWORD_HASH || "").trim();
const AUTH_ENABLED = Boolean(AUTH_USERNAME && AUTH_PASSWORD_HASH);

const ALLOWED_STATE_KEYS = new Set([
  "candidates",
  "users",
  "active_user",
  "notifications",
  "master_companies",
  "master_positions",
  "master_languages",
  "master_countries",
  "open_jobs",
  "interviews",
  "system_settings",
  "audit_logs",
  "visible_cols",
  "lang"
]);

const ALLOWED_CV_EXT = new Set([".pdf", ".docx", ".doc", ".txt", ".md", ".rtf"]);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_CV_BYTES }
});

// Simple in-memory rate limiter for login endpoint (10 attempts / 15 min per IP)
const loginAttempts = new Map();
function checkLoginRateLimit(ip) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= 10;
}

function hashToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function verifyPassword(password, storedHash) {
  const parts = String(storedHash).split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(keyHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  header.split(";").forEach(pair => {
    const idx = pair.indexOf("=");
    if (idx === -1) return;
    const k = pair.slice(0, idx).trim();
    const v = pair.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

function setSessionCookie(res, token, maxAgeSec, isSecure) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSec}`
  ];
  if (isSecure) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

function clearSessionCookie(res, isSecure) {
  const parts = [
    `${SESSION_COOKIE}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0"
  ];
  if (isSecure) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

async function getValidSession(req) {
  if (!AUTH_ENABLED) return { username: "AUL SuperAdmin", role: "superadmin" };
  const cookies = parseCookies(req);
  const rawToken = cookies[SESSION_COOKIE];
  if (!rawToken || rawToken.length < 32) return null;

  const tHash = hashToken(rawToken);
  const { rows } = await pool.query(
    "SELECT username, role, expires_at FROM nk_sessions WHERE token_hash = $1 AND expires_at > NOW()",
    [tHash]
  );
  return rows[0] || null;
}

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "15mb" }));

app.use("/api", (_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  next();
});

async function requireAuth(req, res, next) {
  try {
    const session = await getValidSession(req);
    if (!session) {
      return res.status(401).json({ ok: false, error: "Authentication required" });
    }
    req.session = session;
    next();
  } catch (err) {
    res.status(500).json({ ok: false, error: "Auth check failed" });
  }
}

async function initDatabase() {
  const schemaPath = path.join(__dirname, "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf8");
  await pool.query(sql);
  // Purge expired sessions on startup
  await pool.query("DELETE FROM nk_sessions WHERE expires_at <= NOW()").catch(() => {});
  console.log("[DB] PostgreSQL schema verified. Auth enabled:", AUTH_ENABLED);
}

// ============================================================================
// PUBLIC ENDPOINTS (Health & Authentication)
// ============================================================================
app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({
      ok: true,
      service: "nextkerja-api",
      database: "postgresql",
      authRequired: AUTH_ENABLED,
      storage: getStorageStatus(),
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: "Database unavailable" });
  }
});

app.get("/api/auth/me", async (req, res) => {
  try {
    const session = await getValidSession(req);
    if (!session) return res.status(401).json({ ok: false, authenticated: false });
    res.json({
      ok: true,
      authenticated: true,
      username: session.username,
      role: session.role
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: "Session check failed" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  if (!AUTH_ENABLED) {
    return res.json({ ok: true, username: "AUL SuperAdmin", role: "superadmin" });
  }
  const clientIp = req.ip || req.socket.remoteAddress || "unknown";
  if (!checkLoginRateLimit(clientIp)) {
    return res.status(429).json({ ok: false, error: "Terlalu banyak percobaan login. Coba lagi 15 menit lagi." });
  }

  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  const remember = Boolean(req.body?.remember);

  const userBuf = Buffer.from(username);
  const expectedBuf = Buffer.from(AUTH_USERNAME);
  const userMatch = userBuf.length === expectedBuf.length && crypto.timingSafeEqual(userBuf, expectedBuf);
  const passMatch = verifyPassword(password, AUTH_PASSWORD_HASH);

  if (!userMatch || !passMatch) {
    return res.status(401).json({ ok: false, error: "Username atau password salah." });
  }

  try {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tHash = hashToken(rawToken);
    const ttlMs = remember ? SESSION_TTL_LONG_MS : SESSION_TTL_SHORT_MS;
    const expiresAt = new Date(Date.now() + ttlMs);

    await pool.query(
      "INSERT INTO nk_sessions (token_hash, username, role, expires_at) VALUES ($1, $2, 'superadmin', $3)",
      [tHash, AUTH_USERNAME, expiresAt.toISOString()]
    );

    const isSecure = req.secure || req.get("x-forwarded-proto") === "https";
    setSessionCookie(res, rawToken, Math.floor(ttlMs / 1000), isSecure);
    loginAttempts.delete(clientIp);

    res.json({
      ok: true,
      username: AUTH_USERNAME,
      role: "superadmin"
    });
  } catch (err) {
    console.error("[POST /api/auth/login]", err.message);
    res.status(500).json({ ok: false, error: "Gagal membuat sesi login." });
  }
});

app.post("/api/auth/logout", async (req, res) => {
  try {
    const cookies = parseCookies(req);
    const rawToken = cookies[SESSION_COOKIE];
    if (rawToken) {
      await pool.query("DELETE FROM nk_sessions WHERE token_hash = $1", [hashToken(rawToken)]).catch(() => {});
    }
    const isSecure = req.secure || req.get("x-forwarded-proto") === "https";
    clearSessionCookie(res, isSecure);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: "Logout failed" });
  }
});

// ============================================================================
// PROTECTED ENDPOINTS (Require Valid Login Session)
// ============================================================================
app.get("/api/state", requireAuth, async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT state_key, payload, updated_at FROM nk_state");
    const data = {};
    for (const row of rows) {
      data[row.state_key] = row.payload;
    }
    res.json({ ok: true, state: data });
  } catch (err) {
    console.error("[GET /api/state]", err.message);
    res.status(500).json({ ok: false, error: "Failed to load state" });
  }
});

app.put("/api/state/:key", requireAuth, async (req, res) => {
  const key = req.params.key;
  if (!ALLOWED_STATE_KEYS.has(key)) {
    return res.status(400).json({ ok: false, error: "Invalid state key" });
  }
  if (!req.body || typeof req.body.payload === "undefined") {
    return res.status(400).json({ ok: false, error: "Missing payload" });
  }
  try {
    await pool.query(
      `INSERT INTO nk_state (state_key, payload, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (state_key)
       DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      [key, JSON.stringify(req.body.payload)]
    );
    res.json({ ok: true, key });
  } catch (err) {
    console.error(`[PUT /api/state/${key}]`, err.message);
    res.status(500).json({ ok: false, error: "Failed to save state" });
  }
});

app.delete("/api/state", requireAuth, async (_req, res) => {
  try {
    await pool.query("TRUNCATE TABLE nk_state");
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: "Failed to clear state" });
  }
});

app.post("/api/cv", requireAuth, upload.single("file"), async (req, res) => {
  try {
    let fileKey = (req.body.fileKey || `cv_${Date.now()}`).replace(/[^a-zA-Z0-9._-]/g, "_");
    let candidateId = req.body.candidateId || null;
    let fileName = req.file ? req.file.originalname : (req.body.fileName || "resume.pdf");
    let mimeType = req.file ? req.file.mimetype : (req.body.mimeType || "application/pdf");
    let buffer = req.file ? req.file.buffer : null;

    if (!buffer && typeof req.body.dataUrl === "string") {
      const match = req.body.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) return res.status(400).json({ ok: false, error: "Invalid base64 dataUrl" });
      mimeType = match[1];
      buffer = Buffer.from(match[2], "base64");
    }

    if (!buffer || buffer.length === 0) {
      return res.status(400).json({ ok: false, error: "Empty file" });
    }
    if (buffer.length > MAX_CV_BYTES) {
      return res.status(413).json({ ok: false, error: "File exceeds 15 MB limit" });
    }

    const ext = path.extname(fileName).toLowerCase();
    if (ext && !ALLOWED_CV_EXT.has(ext)) {
      return res.status(400).json({ ok: false, error: "Unsupported CV file extension" });
    }

    const stored = await uploadCvBinary({ fileKey, fileName, mimeType, buffer });

    await pool.query(
      `INSERT INTO nk_cv_files (file_key, candidate_id, file_name, mime_type, file_size, storage_provider, gdrive_file_id, local_path, uploaded_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
       ON CONFLICT (file_key)
       DO UPDATE SET file_name = EXCLUDED.file_name, mime_type = EXCLUDED.mime_type,
                     file_size = EXCLUDED.file_size, storage_provider = EXCLUDED.storage_provider,
                     gdrive_file_id = EXCLUDED.gdrive_file_id, local_path = EXCLUDED.local_path,
                     uploaded_at = NOW()`,
      [fileKey, candidateId, fileName, mimeType, buffer.length, stored.storageProvider, stored.gdriveFileId, stored.localPath]
    );

    res.json({
      ok: true,
      fileKey,
      fileName,
      mimeType,
      fileSize: buffer.length,
      storageProvider: stored.storageProvider
    });
  } catch (err) {
    console.error("[POST /api/cv]", err.message);
    res.status(500).json({ ok: false, error: "Failed to upload CV" });
  }
});

app.get("/api/cv/:fileKey", requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM nk_cv_files WHERE file_key = $1", [req.params.fileKey]);
    if (!rows.length) return res.status(404).json({ ok: false, error: "CV not found" });

    const rec = rows[0];
    const stream = await getCvReadStream(rec);
    if (!stream) return res.status(404).json({ ok: false, error: "CV binary missing" });

    const safeFileName = rec.file_name.replace(/["\r\n]/g, "_");
    res.setHeader("Content-Type", rec.mime_type || "application/octet-stream");
    res.setHeader("Content-Disposition", `inline; filename="${safeFileName}"`);
    stream.on("error", () => {
      if (!res.headersSent) res.status(500).end("Stream error");
    });
    stream.pipe(res);
  } catch (err) {
    console.error("[GET /api/cv/:fileKey]", err.message);
    res.status(500).json({ ok: false, error: "Failed to fetch CV" });
  }
});

app.delete("/api/cv/:fileKey", requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM nk_cv_files WHERE file_key = $1", [req.params.fileKey]);
    if (rows.length) {
      await deleteCvBinary(rows[0]);
      await pool.query("DELETE FROM nk_cv_files WHERE file_key = $1", [req.params.fileKey]);
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: "Failed to delete CV" });
  }
});

(async () => {
  for (let i = 1; i <= 15; i++) {
    try {
      await initDatabase();
      break;
    } catch (err) {
      console.log(`[DB] Waiting for PostgreSQL (${i}/15)...`, err.message);
      await new Promise(r => setTimeout(r, 2000));
    }
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[NextKerja API] Listening on :${PORT} | Auth: ${AUTH_ENABLED} | Storage:`, getStorageStatus());
  });
})();
