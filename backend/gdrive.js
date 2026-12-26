/**
 * Private Google Drive Storage Adapter for NextKerja
 * Supports OAuth2 Refresh Token OR Service Account JSON.
 * Falls back safely to local VPS volume (/data/uploads) when credentials are not yet configured.
 */
const fs = require("fs");
const path = require("path");
const { Readable } = require("stream");
const { google } = require("googleapis");

const LOCAL_UPLOAD_DIR = process.env.LOCAL_UPLOAD_DIR || "/data/uploads";
fs.mkdirSync(LOCAL_UPLOAD_DIR, { recursive: true });

let cachedDrive = null;
let driveMode = "local-fallback";

function initDriveClient() {
  if (cachedDrive) return { drive: cachedDrive, mode: driveMode };

  const folderId = (process.env.GOOGLE_DRIVE_FOLDER_ID || "").trim();
  const saJsonRaw = (process.env.GOOGLE_SERVICE_ACCOUNT_JSON || "").trim();
  const saKeyFile = (process.env.GOOGLE_SERVICE_ACCOUNT_FILE || "").trim();
  const clientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();
  const refreshToken = (process.env.GOOGLE_REFRESH_TOKEN || "").trim();

  try {
    if (clientId && clientSecret && refreshToken) {
      const oauth2 = new google.auth.OAuth2(clientId, clientSecret);
      oauth2.setCredentials({ refresh_token: refreshToken });
      cachedDrive = google.drive({ version: "v3", auth: oauth2 });
      driveMode = "gdrive-oauth2";
      return { drive: cachedDrive, mode: driveMode, folderId };
    }

    if (saJsonRaw || (saKeyFile && fs.existsSync(saKeyFile))) {
      const credentials = saJsonRaw ? JSON.parse(saJsonRaw) : JSON.parse(fs.readFileSync(saKeyFile, "utf8"));
      const auth = new google.auth.GoogleAuth({
        credentials,
        scopes: ["https://www.googleapis.com/auth/drive.file"]
      });
      cachedDrive = google.drive({ version: "v3", auth });
      driveMode = "gdrive-service-account";
      return { drive: cachedDrive, mode: driveMode, folderId };
    }
  } catch (err) {
    console.error("[GDrive] Failed to initialize Google Drive client, using local fallback:", err.message);
  }

  driveMode = "local-fallback";
  return { drive: null, mode: driveMode, folderId };
}

function getStorageStatus() {
  const { mode } = initDriveClient();
  return {
    provider: mode.startsWith("gdrive") ? "gdrive" : "local-fallback",
    mode,
    folderConfigured: Boolean((process.env.GOOGLE_DRIVE_FOLDER_ID || "").trim())
  };
}

async function uploadCvBinary({ fileKey, fileName, mimeType, buffer }) {
  const { drive, folderId } = initDriveClient();

  if (drive) {
    const requestBody = {
      name: `${fileKey}__${fileName}`,
      mimeType: mimeType || "application/octet-stream"
    };
    if (folderId) requestBody.parents = [folderId];

    const res = await drive.files.create({
      requestBody,
      media: {
        mimeType: mimeType || "application/octet-stream",
        body: Readable.from(buffer)
      },
      fields: "id, name, size"
    });

    return {
      storageProvider: "gdrive",
      gdriveFileId: res.data.id,
      localPath: null
    };
  }

  // Safe local fallback on VPS volume
  const safeName = fileKey.replace(/[^a-zA-Z0-9._-]/g, "_");
  const fullPath = path.join(LOCAL_UPLOAD_DIR, safeName);
  fs.writeFileSync(fullPath, buffer);
  return {
    storageProvider: "local",
    gdriveFileId: null,
    localPath: fullPath
  };
}

async function getCvReadStream(record) {
  if (record.storage_provider === "gdrive" && record.gdrive_file_id) {
    const { drive } = initDriveClient();
    if (!drive) throw new Error("Google Drive client not initialized");
    const res = await drive.files.get(
      { fileId: record.gdrive_file_id, alt: "media" },
      { responseType: "stream" }
    );
    return res.data;
  }

  if (record.local_path && fs.existsSync(record.local_path)) {
    return fs.createReadStream(record.local_path);
  }

  return null;
}

async function deleteCvBinary(record) {
  if (record.storage_provider === "gdrive" && record.gdrive_file_id) {
    const { drive } = initDriveClient();
    if (drive) {
      await drive.files.delete({ fileId: record.gdrive_file_id }).catch(() => {});
    }
  }
  if (record.local_path && fs.existsSync(record.local_path)) {
    fs.unlinkSync(record.local_path);
  }
}

module.exports = {
  getStorageStatus,
  uploadCvBinary,
  getCvReadStream,
  deleteCvBinary
};
