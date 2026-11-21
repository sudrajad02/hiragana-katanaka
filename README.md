# KanaTest — Aplikasi Persiapan JLPT N5 (Hiragana, Katakana & Kanji Alam)

Aplikasi web full-stack untuk mempersiapkan kelulusan **JLPT N5** melalui latihan **46 huruf dasar Hiragana** (`あ`–`ん`), **46 huruf dasar Katakana** (`ア`–`ン`), serta **15 Kanji Alam inti JLPT N5** (`日`, `月`, `火`, `水`, `木`, `金`, `土`, `山`, `川`, `田`, `雨`, `天`, `気`, `花`, `空`).

## Fitur Utama

- **Akun & Autentikasi**: Register dan login per pengguna (username/email + password bcrypt, JWT HttpOnly cookie) sehingga riwayat ujian, progres menulis, dan kesiapan N5 tersimpan terpisah di MySQL.
- **Progres Kesiapan JLPT N5**:
  - Ringkasan progres di Beranda untuk 3 pilar aktif (**Hiragana 46**, **Katakana 46**, **Kanji Alam N5 15**) dengan kriteria penguasaan akurasi ≥ 80% serta badge status **Lulus N5** pada setiap ujian.
- **Modul Kanji Alam JLPT N5**:
  - Materi belajar lengkap: arti Bahasa Indonesia, On'yomi & Kun'yomi (Kana + Romaji), tips hafalan piktograf, 45 contoh kosakata N5 beserta audio pelafalan (`ja-JP`), dan kanvas latihan menulis interaktif KanjiVG (Guided + Freehand + animasi urutan goresan).
  - Ujian Kanji N5 **Pilihan Ganda murni tanpa Romaji** ala format resmi JLPT N5: **Kanji → Arti**, **Arti → Kanji**, **Kanji → Bacaan** (Kun'yomi Hiragana / On'yomi Katakana), **Bacaan Kosakata N5**, dan **Campuran N5**.
- **Konfigurasi Ujian Kana & Opsi Timer Maju/Mundur**:
  - Ujian Kana mendukung **Hiragana**, **Katakana**, atau **Campuran**, mode **Pilihan Ganda** maupun **Ketik Romaji**, filter baris huruf, serta **Weakness Drill** (Kana & Kanji).
  - Pilihan **Timer Maju** (stopwatch tanpa batas) atau **Timer Mundur** (simulasi ritme ujian JLPT: 15 / 30 / 45 detik per soal dengan auto-kumpul saat waktu habis).
- **Tabel Belajar & Latihan Menulis KanjiVG**:
  - Referensi Gojūon dan Kanji N5 lengkap dengan indikator akurasi pribadi, statistik latihan menulis, serta toggle Light/Dark mode.

## Tech Stack

- **Frontend (`client/`)**: React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui, React Router, Lucide React.
- **Backend (`server/`)**: Go, Gin, GORM (`gorm.io/driver/mysql`), JWT (`golang-jwt/jwt/v5`), bcrypt.
- **Database**: MySQL (`utf8mb4`).

---

## Cara Menjalankan Lokal

### 1. Siapkan Database MySQL

Buat database `hiragana_katakana_test` di container Docker MySQL lokal kamu (atau jalankan file [server/migrations/init.sql](server/migrations/init.sql)):

```powershell
docker exec -i mysql mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS hiragana_katakana_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

### 2. Konfigurasi Backend (`server/.env`)

Sesuaikan isi [server/.env](server/.env) (lihat contoh di [server/.env.example](server/.env.example)) dengan user dan password MySQL lokalmu:

```env
PORT=8080
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=password_mysql_kamu
DB_NAME=hiragana_katakana_test
JWT_SECRET=ganti-dengan-secret-key-minimal-32-karakter-untuk-dev
CORS_ORIGIN=http://localhost:5173
COOKIE_SECURE=false
```

### 3. Jalankan Backend (Go API)

Server akan otomatis melakukan migrasi tabel dan mengisi data 92 huruf Kana (46 Hiragana + 46 Katakana) serta 15 Kanji Alam JLPT N5 (+ 45 kosakata N5) saat pertama kali dijalankan:

```powershell
cd server
go run ./cmd/api
```

Backend berjalan di `http://localhost:8080`.

### 4. Jalankan Frontend (React + Vite)

Buka terminal baru:

```powershell
cd client
npm install
npm run dev
```

Buka `http://localhost:5173` di browser (request `/api/*` otomatis di-proxy ke `http://localhost:8080`).

---

## Menjalankan Automated Test & Build

### Backend Tests (Go + In-Memory SQLite)

```powershell
cd server
go test -v ./...
```

### Frontend TypeScript Check & Production Build

```powershell
cd client
npm run build
npm run lint
```
