# GitHub Actions CI/CD

Workflow `.github/workflows/cicd.yml` menjalankan `npm ci`, Prisma generate/db push/seed pada database CI terisolasi, unit test, production build, HTTP integration test dan browser desktop/mobile test. Screenshot/log disimpan 7 hari. PR hanya menjalankan CI; deploy hanya dari `main` setelah CI lulus. `workflow_dispatch` dapat digunakan untuk mengulang.

## Aktifkan deployment

Deployment sengaja belum aktif sampai VPS disiapkan. Di GitHub **Settings → Secrets and variables → Actions → Variables**, buat repository variable `DEPLOY_ENABLED=true`. Buat Environment `production` dan batasi deployment branch ke `main`. Aktifkan required reviewer jika ingin persetujuan sebelum deploy.

Tambahkan secrets berikut di Environment `production` (bukan di repository/file/chat):

| Secret            | Isi                                                                                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `VPS_HOST`        | IP atau hostname VPS                                                                                                              |
| `VPS_USER`        | User SSH non-root, contoh `ubuntu`                                                                                                |
| `VPS_PORT`        | Port SSH, default 22                                                                                                              |
| `VPS_SSH_KEY`     | Private key deployment khusus; public key masuk authorized_keys user VPS                                                          |
| `VPS_KNOWN_HOSTS` | Baris known_hosts server, verifikasi fingerprint lewat console VPS tepercaya sebelum menyimpan; port custom memakai `[host]:port` |

Host-key verification selalu aktif. Runner GitHub harus dapat menjangkau port SSH VPS. Gunakan key terpisah dari key pribadi dan batasi akun deployment pada aplikasi ini.

## Bootstrap VPS satu kali

Node.js 22+, npm, Git, PostgreSQL client (pg_dump), curl, util-linux (flock), Nginx dan systemd diperlukan. Layout CI/CD memakai release terpisah dan database persisten, berbeda dari instalasi satu folder di README.

```bash
sudo apt-get update
sudo apt-get install -y git postgresql-client curl util-linux nginx
sudo mkdir -p /srv/cloudsierra/{releases,shared,backups}
sudo chown -R ubuntu:ubuntu /srv/cloudsierra
git clone https://github.com/AkmalFounder/CloudSierra.git /srv/cloudsierra/releases/bootstrap
cd /srv/cloudsierra/releases/bootstrap
cp .env.example /srv/cloudsierra/shared/.env
nano /srv/cloudsierra/shared/.env
```

Set `DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/cloudsierra?schema=public"`, email dan password unik. Untuk instalasi baru saja:

```bash
chmod 600 /srv/cloudsierra/shared/.env
ln -s /srv/cloudsierra/shared/.env .env
npm ci
npm run db:migrate
npm run db:seed
npm run build
ln -s /srv/cloudsierra/releases/bootstrap /srv/cloudsierra/current
```

Untuk instalasi SQLite lama, lakukan cutover manual sesuai [panduan PostgreSQL](postgresql.md) sebelum mengaktifkan deploy otomatis. Jangan menjalankan seed sebelum impor data lama.

Sesuaikan unit systemd dari README:

```ini
User=ubuntu
WorkingDirectory=/srv/cloudsierra/current
EnvironmentFile=/srv/cloudsierra/shared/.env
ExecStart=/usr/bin/node /srv/cloudsierra/current/node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000
```

Gunakan `sudo visudo -f /etc/sudoers.d/cloudsierra-deploy` untuk memberi izin terbatas (sesuaikan user dan lokasi systemctl):

```sudoers
ubuntu ALL=(root) NOPASSWD: /usr/bin/systemctl restart cloudsierra
```

Lalu `sudo systemctl daemon-reload && sudo systemctl restart cloudsierra`. Konfigurasi Nginx/HTTPS tetap mengikuti README. Pastikan `/login` merespons dari loopback sebelum mengaktifkan `DEPLOY_ENABLED`.

## Perilaku deployment

Source dari commit yang lulus CI dikirim sebagai artifact, dibangun di folder release baru dengan `.env` VPS. Setelah build, PostgreSQL dibackup menggunakan pg_dump dan migrasi versioned yang pending diterapkan, symlink `current` diganti atomik, service direstart, kemudian health check `/login` dijalankan. Kegagalan build tidak mengubah versi aktif; kegagalan restart/health check mencoba memulihkan release sebelumnya. Restart menimbulkan downtime singkat, bukan zero-downtime. Rollback service yang gagal tetap membutuhkan pemeriksaan operator.

Tidak ada `db push`, seed, atau reset database otomatis saat deploy. `prisma migrate deploy` hanya menerapkan migrasi berversi; rollback symlink tidak membatalkan migrasi database. Perubahan schema memblokir deployment sampai migrasi direview dan diterapkan operator beserta baseline release yang sesuai. Siapkan migrasi Prisma versioned sebelum perubahan schema produksi. Health check HTTP bukan pengganti tes provisioning/payment nyata.

Release lama, arsip incoming, dan backup sengaja dipertahankan untuk recovery. Atur retensi/monitoring disk di VPS; hapus hanya release yang bukan `current` atau target rollback dan backup yang sudah disalin aman. `.env` produksi tidak pernah dikirim dari GitHub.
