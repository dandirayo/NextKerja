# Panduan Setup VPS `nextkerja.my.id` + PostgreSQL + Google Drive Storage

Dokumen ini menjelaskan arsitektur produksi **NextKerja** di VPS (`43.173.26.122`) dengan **Database PostgreSQL penuh di VPS** dan **File Storage CV privat di Google Drive**.

---

## 1. Status & Arsitektur Produksi

- **Status Saat Ini (AKTIF)**:
  - **Domain**: `https://nextkerja.my.id` (Auto-HTTPS via Caddy + Let's Encrypt)
  - **Frontend Static**: `/var/www/nextkerja` (dilayani langsung oleh Caddy dengan header keamanan lengkap)
  - **Backend API**: Container `nextkerja-api` (`127.0.0.1:8096`) melayani `/api/*`
  - **Database Penuh**: Container `nextkerja-db` (`postgres:16-alpine`, volume `nextkerja_pgdata`) menyimpan seluruh data kandidat, rekomendasi, lowongan, jadwal interview, user, master data, & audit log
  - **Storage File CV (Aktif Sementara)**: Volume lokal VPS (`nextkerja_uploads` → `/data/uploads`) — cepat, aman, dan 100% privat di-stream via `/api/cv/:fileKey`.
- **Rencana Tahap Berikutnya (DITAHAN / BACKLOG)**:
  - **Google Drive API v3 Storage**: Adapter `backend/gdrive.js` sudah siap pakai; tinggal mengisi 4 variabel di `/srv/nextkerja/.env` kapan pun Anda ingin memindahkan penyimpanan file CV dari volume lokal VPS ke Google Drive.

---

## 2. Langkah 1 — Arahkan DNS Domain `nextkerja.my.id`

Di panel DNS registrar domain `nextkerja.my.id` (misal Cloudflare / Niagahoster / DomaiNesia / Rumahweb), tambahkan 2 record berikut:

| Type | Name / Host | Value / Target | TTL |
| :--- | :--- | :--- | :--- |
| **A** | `@` | `43.173.26.122` | Auto / 300 |
| **A** | `www` | `43.173.26.122` | Auto / 300 |

*(Jika memakai Cloudflare, sementara set **DNS Only / awan abu-abu** dulu sampai sertifikat SSL Caddy terbit, lalu boleh aktifkan proxy.)*

---

## 3. Langkah 2 — Hubungkan Google Drive Storage (5 Menit)

Agar semua upload CV langsung tersimpan di Google Drive Anda:

1. Buat folder khusus di Google Drive Anda (misal: `NextKerja_CV_Storage`), lalu salin **Folder ID** dari URL-nya (`https://drive.google.com/drive/folders/<FOLDER_ID>`).
2. Buka [Google Cloud Console](https://console.cloud.google.com/) → buat project → aktifkan **Google Drive API**.
3. Buat kredensial **OAuth 2.0 Client ID (Web Application)** dengan Redirect URI `https://developers.google.com/oauthplayground`.
4. Buka [OAuth 2.0 Playground](https://developers.google.com/oauthplayground/) → klik ikon gir (Settings) → centang *Use your own OAuth credentials* → isi Client ID & Client Secret → pilih scope `https://www.googleapis.com/auth/drive.file` → *Authorize* → *Exchange authorization code for tokens* → salin **`refresh_token`**.
5. Edit file `/srv/nextkerja/.env` di VPS:
   ```bash
   ssh ubuntu@43.173.26.122 "nano /srv/nextkerja/.env"
   ```
   Isi 4 baris berikut:
   ```env
   GOOGLE_DRIVE_FOLDER_ID=isi_folder_id_anda
   GOOGLE_CLIENT_ID=isi_client_id_anda
   GOOGLE_CLIENT_SECRET=isi_client_secret_anda
   GOOGLE_REFRESH_TOKEN=isi_refresh_token_anda
   ```
6. Restart container API:
   ```bash
   ssh ubuntu@43.173.26.122 "cd /srv/nextkerja && sudo docker compose -f docker-compose.vps.yml up -d --force-recreate nextkerja-api"
   ```
7. Cek status Google Drive aktif:
   ```bash
   curl -s https://nextkerja.my.id/api/health
   ```
   Pastikan muncul `"storage": { "provider": "gdrive", "mode": "gdrive-oauth2", "folderConfigured": true }`.
