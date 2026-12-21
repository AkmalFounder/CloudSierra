# CloudSierra

Automation GitHub Actions: lihat [panduan CI/CD](docs/cicd.md) untuk test/build otomatis dan konfigurasi deployment SSH ke VPS.

Console pelanggan VPS NAT dengan Next.js App Router, React, TypeScript, Tailwind CSS, Lucide, Prisma dan SQLite. Tema navy/putih/sky, logo SVG awan–pegunungan, sidebar responsif, login, dashboard, deploy, detail VPS, aturan NAT, domain forwarding, reinstall OS dan billing.

## Batas demo

**Ini simulator panel pelanggan, bukan hypervisor atau gateway NAT produksi.** Deploy, start/stop/restart dan reinstall mengubah database. Status Deploying beralih ke Running setelah 4 detik ketika API berikutnya dibaca; UI polling setiap 10 detik. Grafik dan bandwidth adalah ilustrasi. Domain tidak mengubah DNS; Auto-SSL tetap pending. QRIS/VA menambah kredit demo tanpa uang nyata. `203.0.113.42` adalah IP dokumentasi. Belum terintegrasi Proxmox, nftables, ACME, monitoring atau payment gateway. API privat situs referensi belum direkam/disalin.

## Instalasi lokal

Gunakan Node.js 22 LTS atau lebih baru. Dari root repositori:

```bash
npm ci
cp .env.example .env
nano .env
# Ganti DEMO_PASSWORD dengan password unik minimal 12 karakter.
npm run db:push
npm run db:seed
npm run dev
```
 test
Login di `/login` menggunakan `DEMO_EMAIL` dan `DEMO_PASSWORD` yang Anda tentukan. Seed idempoten: akun yang sudah ada tidak diganti password/saldonya. Akun awal mempunyai 2 VPS, 3 aturan NAT, dan Rp250.000 kredit demo. `.env` dan database tidak disimpan di Git. Domain `registry.npmjs.org` dan `binaries.prisma.sh` harus dapat diakses saat setup, dengan verifikasi TLS/checksum tetap aktif.

```bash
npm test
npm run build
npm start
# Pada terminal lain, ketika app sudah berjalan:
npm run test:integration
## Tes browser (instal Chromium satu kali):
npx playwright install chromium
npm run test:browser
```

Tes integrasi membuat akun sementara terisolasi, menguji HTTP API dan membersihkan akun tersebut di akhir. Gunakan hanya di database development/demo. `TEST_BASE_URL` opsional; default `http://localhost:3000`.

Tes browser juga memakai akun sementara dan menyimpan screenshot desktop/mobile di `test-results/` (diabaikan Git). Jika memakai Chromium sistem, jalankan `CHROMIUM_PATH=/usr/bin/chromium npm run test:browser`. Override dependency PostCSS, Effect, dan deepmerge-ts mengunci versi perbaikan advisory tanpa mengganti Prisma major; build dan tes harus dijalankan ulang saat upgrade dependency.

## Halaman dan API

| Halaman       | Fungsi                                            |
| ------------- | ------------------------------------------------- |
| `/login`      | Login menggunakan akun seed                       |
| `/vps`        | Ringkasan, pencarian instance, start/stop/restart |
| `/vps/[id]`   | Overview, NAT CRUD, domain, reinstall             |
| `/vps/deploy` | Pilihan paket/OS/siklus dan pengurangan saldo     |
| `/billing`    | Kredit, invoice dan simulasi top-up               |

API: `/api/auth`, `/api/logout`, `/api/vps`, `/api/port-forwarding`, `/api/domains`, `/api/billing`. Mutasi membutuhkan origin yang sama. Endpoint data membutuhkan sesi cookie HttpOnly (24 jam). Password disimpan dengan salted scrypt. Kepemilikan VPS diverifikasi. Port unik per IP publik dan protokol termasuk overlap TCP/UDP diperiksa dalam transaksi. Pengurangan saldo + pembuatan VPS + invoice bersifat atomik. Password root tidak dikirim dalam respons API. Login dibatasi per email dalam memori proses; gunakan pembatasan tambahan di reverse proxy untuk publik.

## Deploy ke Ubuntu 24.04

Pasang Git, Nginx, Certbot dan Node.js 22 LTS dari sumber resmi. Jalankan aplikasi sebagai user non-root, misalnya `ubuntu`.

```bash
git clone https://github.com/AkmalFounder/CloudSierra.git
cd CloudSierra
npm ci
cp .env.example .env
nano .env
# Isi email dan password unik sebelum seed.
npm run db:push
npm run db:seed
npm test
npm run build
```

Buat `/etc/systemd/system/cloudsierra.service`, sesuaikan user, direktori dan lokasi Node (lihat `command -v node`):

```ini
[Unit]
Description=CloudSierra console
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu/CloudSierra
Environment=NODE_ENV=production
EnvironmentFile=/home/ubuntu/CloudSierra/.env
ExecStart=/usr/bin/node /home/ubuntu/CloudSierra/node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

Buat `/etc/nginx/sites-available/cloudsierra`, ganti domain:

```nginx
server {
    listen 80;
    server_name console.domainanda.id;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/cloudsierra /etc/nginx/sites-enabled/cloudsierra
sudo systemctl daemon-reload
sudo systemctl enable --now cloudsierra
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d console.domainanda.id
sudo journalctl -u cloudsierra -n 100
```

DNS A domain harus menunjuk IP VPS. Izinkan 80/443 dan port SSH pada firewall; jangan expose port 3000. Aktifkan HTTPS sebelum penggunaan publik. Jangan menggunakan kredensial development untuk deployment. Batasi permission `.env` untuk user aplikasi (`chmod 600 .env`).

### Update dan backup

Backup `prisma/dev.db` memakai SQLite backup API atau hentikan service sebelum menyalinnya. Simpan `.env` terpisah. Untuk update: backup, `git pull --ff-only`, `npm ci`, tinjau perubahan schema sebelum `npm run db:push`, `npm run build`, lalu `sudo systemctl restart cloudsierra`. Jangan gunakan `--force-reset` pada database berisi data. Siapkan migrasi versioned sebelum perubahan schema produksi. SQLite cocok untuk satu proses aplikasi; gunakan PostgreSQL dan job queue sebelum scale horizontal.

### Sebelum layanan komersial

Integrasikan provisioning nyata, gateway NAT, metrik, verifikasi kepemilikan domain, ACME, pembayaran dengan webhook terverifikasi/idempoten, audit log, pemulihan password, rate limiting terdistribusi dan backup teruji. Nonaktifkan top-up simulasi; saldo demo bukan saldo uang nyata.
