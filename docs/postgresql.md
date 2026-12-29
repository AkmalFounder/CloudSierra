# Migrasi SQLite → PostgreSQL

Kode sekarang menggunakan PostgreSQL 16+ dan migrasi Prisma berversi. Node.js 22.13+ dibutuhkan oleh importer `node:sqlite`. Importer membuka SQLite read-only, melakukan integrity check, mempertahankan ID, saldo, hash password, instance, aturan NAT, domain, tanggal dan invoice. Sesi tidak diimpor: pengguna harus login ulang. Target wajib kosong; seluruh impor berjalan dalam satu transaksi dan dibatalkan bila ada error. Tidak ada penghapusan atau konversi file SQLite di tempat.

## Instalasi baru di Ubuntu 24.04

```bash
sudo apt update
sudo apt install postgresql postgresql-client
sudo -u postgres psql
```

Di psql buat role tanpa privilege admin dan database miliknya:

```sql
CREATE ROLE cloudsierra LOGIN;
\password cloudsierra
CREATE DATABASE cloudsierra OWNER cloudsierra;
\q
```

Gunakan password unik. Set `.env` aplikasi: `DATABASE_URL="postgresql://cloudsierra:URL_ENCODED_PASSWORD@127.0.0.1:5432/cloudsierra?schema=public"`. Encode karakter khusus password dalam URL. Untuk database remote gunakan TLS yang memverifikasi sertifikat sesuai konfigurasi provider. Jangan buka port PostgreSQL ke internet publik.

```bash
npm ci
npx prisma generate
npm run db:migrate
# Seed hanya untuk database baru tanpa data lama:
npm run db:seed
npm test
npm run build
```

## Cutover instalasi SQLite yang sudah berisi data

1. Nonaktifkan `DEPLOY_ENABLED` sementara. Siapkan release PostgreSQL terpisah; jangan timpa release SQLite yang sedang berjalan. Simpan versi lama dan `.env` lama untuk rollback.
2. Jadwalkan maintenance dan hentikan semua penulis SQLite (service, worker, script). Buat salinan offline `dev.db` beserta backup lingkungan. Pastikan tidak ada WAL yang belum checkpoint sebelum menyalin; SQLite `.backup` lebih aman jika tersedia. Jangan commit backup ke Git.
3. Buat database PostgreSQL kosong dan set DATABASE_URL pada `.env` release baru, bukan konfigurasi release SQLite lama.
4. Jalankan dari release PostgreSQL:

```bash
npm ci
npx prisma generate
npm run db:migrate
npm run db:import-sqlite -- /absolute/path/to/offline-backup.db
# Jangan jalankan seed sebelum import.
npm run db:verify-import -- /absolute/path/to/offline-backup.db
npm test
npm run build
```

5. Jalankan aplikasi baru dan cek login akun lama, saldo, invoice, pemetaan port, domain, dan jumlah record. Password lama tetap berlaku. Ubah service/symlink ke release PostgreSQL hanya setelah verifikasi. Jalankan health check, lalu aktifkan deploy lagi. Untuk layout CI/CD, update shared/.env dan baseline `current` ke release PostgreSQL lewat cutover manual; deployment otomatis sengaja menolak pergantian provider/schema dari release SQLite.
6. Simpan SQLite lama sebagai backup read-only sampai periode rollback berakhir. Jika rollback sebelum ada penulisan di PostgreSQL, kembalikan release lama beserta `.env` SQLite lama. Setelah PostgreSQL menerima data baru, rollback membutuhkan rekonsiliasi data; jangan sekadar mengembalikan symlink.

Importer tidak bisa dijalankan ulang pada target berisi data; tidak ada opsi overwrite. Jika gagal, perbaiki penyebab dan ulangi pada target kosong. Volume besar memerlukan pengujian durasi maintenance karena importer membaca snapshot SQLite ke memori.

## Backup dan deploy berikutnya

Pasang `pg_dump` versi 16 atau versi yang sama/lebih baru dari server. `npm run db:backup -- /backup/cloudsierra.dump` menggunakan koneksi dari `.env`, menulis file mode 0600, dan menolak menimpa file. File dari proses backup gagal adalah parsial dan tidak boleh digunakan. Restore diuji pada database terpisah dengan `pg_restore --no-owner --no-acl --dbname=TARGET /backup/cloudsierra.dump`.

Perubahan schema berikutnya dibuat dengan `prisma migrate dev --name nama_perubahan` pada database development, lalu commit SQL. Pada produksi gunakan `npm run db:migrate`, bukan `db push` atau reset. Pipeline mem-backup sebelum migrasi; rollback aplikasi tidak memulihkan schema/data otomatis. Pilih migrasi kompatibel mundur dan uji restore backup.
