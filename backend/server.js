/**
 * NextKerja VPS Production Backend API
 * - Full PostgreSQL JSONB + CV Metadata Persistence
 * - Private Google Drive CV Storage Proxy (with automatic local VPS fallback)
 */
const express = require("express");
const { Pool } = require("pg");
const multer = require("multer");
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

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "15mb" }));

// Optional API token guard if configured
app.use("/api", (req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  const requiredToken = (process.env.API_ACCESS_TOKEN || "").trim();
  if (requiredToken && req.path !== "/health") {
    const provided = req.get("X-NextKerja-Token") || "";
    if (provided !== requiredToken) {
      return res.status(401).json({ error: "Unauthorized" });
    }
  }
  next();
});

async function initDatabase() {
  const schemaPath = path.join(__dirname, "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf8");
  await pool.query(sql);
  console.log("[DB] PostgreSQL schema verified.");
}

// Health check
app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({
      ok: true,
      service: "nextkerja-api",
      database: "postgresql",
      storage: getStorageStatus(),
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: "Database unavailable" });
  }
});

// Get all stored state keys
app.get("/api/state", async (_req, res) => {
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

// Upsert a single state key
app.put("/api/state/:key", async (req, res) => {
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

// Reset all state (e.g. Reset Demo Data)
app.delete("/api/state", async (_req, res) => {
  try {
    await pool.query("TRUNCATE TABLE nk_state");
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: "Failed to clear state" });
  }
});

// Upload CV binary (multipart/form-data OR JSON base64 dataUrl)
app.post("/api/cv", upload.single("file"), async (req, res) => {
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

// Stream private CV file by fileKey
app.get("/api/cv/:fileKey", async (req, res) => {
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

// Delete CV file
app.delete("/api/cv/:fileKey", async (req, res) => {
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
    console.log(`[NextKerja API] Listening on :${PORT} | Storage:`, getStorageStatus());
  });
})();
