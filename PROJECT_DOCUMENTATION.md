# Dokumentasi Project SiKuKos

## 1. Gambaran Umum

SiKuKos adalah aplikasi pencatatan keuangan kos berbasis web. Frontend berada dalam satu file utama `keuangan_kos.html`, sedangkan data diambil dari MySQL melalui API PHP di folder `api/`.

Aplikasi ini digunakan untuk login pemilik kos, melihat dashboard bulanan, memantau data kamar, mencatat transaksi, melihat riwayat transaksi, dan membuat laporan keuangan per bulan.

## 2. Struktur Project

```text
keuangan_kos.html          Halaman utama aplikasi
database.js                Konfigurasi API, data master, dan utilitas global
app.js                     Login, navigasi halaman, dan dashboard
modul_kamar.js             Render data kamar dan statistik kamar
modul_transaksi.js         Input transaksi, ringkasan tanggal, riwayat, pagination
modul_laporan.js           Laporan bulanan, saldo, status pembayaran kamar
api/                       Backend PHP REST API
api/config/database.php    Konfigurasi koneksi MySQL
api/controllers/           Logic endpoint API
api/helpers/               Helper response JSON dan validasi input
sql/schema.sql             Struktur database dan tabel
sql/seed.sql               Data awal untuk demo
```

## 3. Kebutuhan Sistem

Pastikan komputer sudah memiliki:

- PHP 8 atau lebih baru dengan ekstensi `pdo_mysql`
- MySQL atau MariaDB
- Browser modern seperti Chrome atau Edge
- Terminal PowerShell atau CMD

Project ini tidak membutuhkan `npm install` karena tidak memakai build tool Node.js.

## 4. Setup Database MySQL

Jalankan MySQL terlebih dahulu. Jika memakai XAMPP, buka **XAMPP Control Panel**, lalu klik **Start** pada MySQL.

Import database dari terminal di folder project:

```powershell
mysql -u root -p < .\sql\schema.sql
mysql -u root -p < .\sql\seed.sql
```

Jika user MySQL root tidak memakai password, langsung tekan Enter saat diminta password.

Alternatif via phpMyAdmin:

1. Buka `http://localhost/phpmyadmin`.
2. Import file `sql/schema.sql`.
3. Import file `sql/seed.sql`.
4. Pastikan database bernama `sikukos` sudah muncul.

Data login awal dari seed:

```text
Username: pemilik_kos
Password: 123
```

## 5. Konfigurasi Koneksi Database

Konfigurasi default ada di `api/config/database.php`:

```text
DB_HOST = localhost
DB_PORT = 3306
DB_NAME = sikukos
DB_USER = root
DB_PASS = kosong
```

Jika konfigurasi MySQL berbeda, set environment variable sebelum menjalankan server:

```powershell
$env:DB_USER="root"
$env:DB_PASS="password_mysql_anda"
php -S localhost:8000 -t .
```

## 6. Menjalankan Aplikasi

Dari folder project, jalankan server PHP:

```powershell
cd C:\project\keuangan_kos
php -S localhost:8000 -t .
```

Buka aplikasi melalui URL:

```text
http://localhost:8000/keuangan_kos.html
```

Jangan hanya membuka `http://localhost:8000/` karena project tidak memakai `index.html`.

Jika perubahan JavaScript belum terlihat, lakukan hard refresh browser dengan `Ctrl + F5`.

## 7. Struktur Database

Database utama bernama `sikukos` dan terdiri dari tabel berikut:

- `users`: menyimpan akun login pemilik kos.
- `kamar`: menyimpan nomor kamar, penyewa, status kamar, harga sewa, dan status pembayaran.
- `kategori`: menyimpan kategori transaksi, misalnya `Sewa Bulanan`, `Wi-Fi`, `Listrik & Air`.
- `transaksi`: menyimpan semua pemasukan dan pengeluaran.

Relasi utamanya:

- `transaksi.id_user` terhubung ke `users.id_user`.
- `transaksi.id_kamar` terhubung ke `kamar.id_kamar`, boleh `NULL` untuk pengeluaran umum.
- `transaksi.id_kategori` terhubung ke `kategori.id_kategori`.

## 8. Alur Sistem

Alur aplikasi dimulai dari login. Frontend mengirim username dan password ke endpoint `POST /login`. Backend mencari user di tabel `users`, lalu memverifikasi password menggunakan `password_verify()`.

Setelah login berhasil, frontend memanggil data master dari API:

- `GET /kamar`
- `GET /kategori`

Data tersebut disimpan sementara di variabel JavaScript `kamarData` dan `kategoriData`, lalu digunakan untuk mengisi tampilan kamar, dropdown kamar, dan dropdown kategori.

Setiap halaman tidak mengambil data dari dummy JavaScript lagi. Angka dashboard, ringkasan, riwayat, dan laporan dihitung dari tabel MySQL melalui API.

## 9. Fitur Utama

### Login

Login memakai akun dari tabel `users`. Password di database disimpan dalam bentuk hash, bukan teks biasa.

### Dashboard

Dashboard menampilkan data bulan berjalan:

- Total pemasukan bulan ini
- Total pengeluaran bulan ini
- Laba atau rugi bulan ini
- Jumlah kamar terisi dibanding total kamar
- Grafik pemasukan vs pengeluaran per rentang tanggal
- Lima transaksi terbaru bulan ini

Data dashboard berasal dari endpoint:

```text
GET /dashboard?bulan=YYYY-MM
```

### Data Kamar

Halaman ini menampilkan statistik kamar dan kartu kamar. Total kamar dihitung dari jumlah row tabel `kamar`, bukan angka statis. Jika tabel kamar kosong, total akan menjadi `0`.

Status kamar:

- `kosong`: belum ada penyewa
- `terisi + lunas`: pembayaran sudah lunas
- `terisi + belum_bayar`: masuk tunggakan

### Input Transaksi

Form transaksi mengirim data ke:

```text
POST /transaksi
```

Kategori transaksi mengikuti jenis transaksi:

- Pemasukan: `Sewa Bulanan`, `Wi-Fi`, `Lain-lain`
- Pengeluaran: `Listrik & Air`, `Perbaikan Fasilitas`, `Lain-lain`

Metode pembayaran tetap hardcode di frontend karena nilainya sudah dibatasi juga di database.

Ringkasan pada halaman input mengikuti tanggal di field `Tanggal Transaksi`. Jika memilih `2026-05-01`, sistem menghitung transaksi pada tanggal itu saja.

### Riwayat Transaksi

Riwayat transaksi mengambil data dari:

```text
GET /transaksi?jenis=pemasukan&kategori=1&page=1&limit=8
```

Fitur yang tersedia:

- Filter semua jenis, pemasukan, atau pengeluaran
- Filter kategori
- Pagination 8 transaksi per halaman
- Total pemasukan, pengeluaran, dan saldo bersih berdasarkan filter aktif

### Laporan Keuangan

Laporan mengambil data dari:

```text
GET /laporan?bulan=YYYY-MM
```

Laporan menampilkan:

- Total pendapatan per kategori
- Total pengeluaran per kategori
- Laba/rugi bulan yang dipilih
- Saldo awal bulan
- Saldo akhir bulan
- Status pembayaran kamar pada bulan tersebut

Saldo awal bulan dihitung dari semua transaksi sebelum tanggal awal bulan yang dipilih:

```text
saldo_awal = total pemasukan sebelum bulan ini - total pengeluaran sebelum bulan ini
```

## 10. Validasi dan Keamanan

Backend memakai validasi di `api/helpers/validation.php` untuk memastikan input sesuai format. Contohnya:

- Tanggal harus format `YYYY-MM-DD`
- Nominal harus angka positif
- Jenis transaksi hanya `pemasukan` atau `pengeluaran`
- Metode pembayaran hanya nilai yang diizinkan
- Kategori harus sesuai dengan jenis transaksi

Query database memakai PDO prepared statement untuk mengurangi risiko SQL injection. Frontend juga memakai `escapeHtml()` sebelum menampilkan teks dari database agar input pengguna tidak langsung dirender sebagai HTML.

## 11. Endpoint API Penting

```text
POST /login
GET  /kamar
GET  /kategori
GET  /dashboard?bulan=YYYY-MM
POST /transaksi
GET  /ringkasan-hari-ini?tanggal=YYYY-MM-DD
GET  /transaksi?jenis=&kategori=&page=&limit=
GET  /laporan?bulan=YYYY-MM
```

Frontend memanggil endpoint melalui `database.js` dengan base URL:

```javascript
const API_BASE_URL = 'api/index.php';
```

## 12. Cara Menjelaskan Flow Saat Presentasi

Urutan penjelasan yang disarankan:

1. Jelaskan bahwa data tersimpan di MySQL, bukan dummy JavaScript.
2. Tunjukkan tabel utama: `users`, `kamar`, `kategori`, `transaksi`.
3. Jelaskan frontend memanggil PHP API lewat `fetch()`.
4. Jelaskan API mengambil data dari MySQL memakai PDO.
5. Tunjukkan login, dashboard, input transaksi, riwayat, dan laporan.
6. Tekankan bahwa semua angka dihitung dari database sesuai filter tanggal atau bulan.

Dengan alur ini, audiens dapat memahami bahwa aplikasi sudah memiliki pemisahan sederhana antara frontend, backend API, dan database.
