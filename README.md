# AFL-2 Microservice Development: Login & Register dengan Docker

Aplikasi web sederhana untuk **register**, **login**, dan **dashboard** (menampilkan username yang login).
Semua komponen berjalan sebagai container Docker dan dijalankan dengan satu perintah `docker compose`.

| Komponen | Teknologi | Image |
|---|---|---|
| Web | Node.js 24 + Express + Tailwind CSS | `afl2-web` (dari `web/Dockerfile`) |
| Database | PostgreSQL 17 | `afl2-db` (dari `db/Dockerfile`) |
| Load balancer | Nginx | `afl2-lb` (dari `lb/Dockerfile`) |

## Arsitektur

```
                Browser
                   │  http://localhost:8080
                   ▼
          ┌─────────────────┐
          │  lb  (Nginx)    │  load balancer, round-robin
          └────────┬────────┘
     network       │
     "frontend"  ┌─┴──────────────┐
                 ▼                ▼
          ┌────────────┐   ┌────────────┐
          │    web1    │   │    web2    │   2 container dari image afl2-web yang sama
          └─────┬──────┘   └──────┬─────┘
     network    └───────┬─────────┘
     "backend"          ▼
                 ┌─────────────┐
                 │ db (Postgres)│──── volume "db-data" (data permanen)
                 └─────────────┘
```

- Hanya `lb` yang membuka port untuk pengguna (8080). `web1` dan `web2` tidak bisa diakses langsung.
- `db` dibuka di port 5432 **khusus untuk laptop ini sendiri** (`127.0.0.1`), supaya isinya bisa dilihat
  dengan TablePlus. Komputer lain di jaringan tetap tidak bisa mengakses database.
- `lb` hanya ada di network `frontend`, jadi **tidak bisa** menghubungi database.
- `db` hanya ada di network `backend`, jadi hanya `web1`/`web2` yang bisa mengaksesnya.
- Sesi login disimpan di tabel `session` di PostgreSQL, bukan di memori container.
  Karena itu pengguna tetap login walau request berikutnya dilayani container lain.

## Struktur folder

```
afl2-microservice/
├── docker-compose.yml     menjalankan semua container, network, dan volume
├── .env.example           contoh konfigurasi (salin menjadi .env)
├── web/
│   ├── Dockerfile         build image afl2-web (2 tahap: build Tailwind, lalu image final)
│   ├── package.json
│   └── src/
│       ├── server.js      route: /register, /login, /dashboard, /logout, /health
│       ├── db.js          koneksi ke PostgreSQL
│       ├── password.js    hash password (scrypt)
│       ├── views.js       halaman HTML (class Tailwind)
│       └── styles.css     sumber Tailwind: warna, font, motif dinding peti kemas
├── db/
│   ├── Dockerfile         build image afl2-db
│   └── init.sql           membuat tabel users & session
└── lb/
    ├── Dockerfile         build image afl2-lb
    └── nginx.conf         konfigurasi load balancer
```

## Cara menjalankan

1. Buka **Docker Desktop** dan tunggu sampai statusnya *running*.
2. Buat file `.env` (cukup sekali; lewati jika sudah ada):
   ```bash
   cp .env.example .env
   ```
   Lalu ganti `POSTGRES_PASSWORD` dan `SESSION_SECRET` dengan teks acak.
3. Build image dan jalankan semua container:
   ```bash
   docker compose up -d --build
   ```
4. Buka **http://localhost:8080**.

Cek status container (keempatnya harus `Up`, web dan db `healthy`):
```bash
docker compose ps
```

### Melihat isi database dengan TablePlus

Container harus sedang berjalan. Buat koneksi **PostgreSQL** baru:

| Kolom | Isi |
|---|---|
| Host | `localhost` |
| Port | `5432` |
| User | nilai `POSTGRES_USER` di file `.env` |
| Password | nilai `POSTGRES_PASSWORD` di file `.env` |
| Database | nilai `POSTGRES_DB` di file `.env` |

Data user ada di tabel **`users`**, sedangkan sesi login di tabel **`session`**.

Menghentikan:
```bash
docker compose down        # hentikan & hapus container, DATA TETAP ADA di volume
docker compose down -v     # hentikan & HAPUS SEMUA DATA (mulai dari nol)
```

## Pemetaan kriteria penilaian

| Kriteria | Skor | Bukti di project | Cara menunjukkan |
|---|---|---|---|
| Minimal 2 image (web + database) | 15 | 3 image: `afl2-web`, `afl2-db`, `afl2-lb` | `docker images \| grep afl2` |
| Dockerfile untuk build image | 15 | `web/Dockerfile` (multi-stage), `db/Dockerfile`, `lb/Dockerfile` | tunjukkan isi file; `docker compose build` |
| Docker volume | 10 | volume `db-data` di `docker-compose.yml` | Demo 3 |
| Docker network | 10 | network `frontend` & `backend` di `docker-compose.yml` | Demo 4 |
| docker-compose.yml | 10 | `docker-compose.yml` | `docker compose up -d --build` |
| Load balancer | 10 | `lb/nginx.conf` (Nginx → web1 & web2) | Demo 2 |

## Skenario demo untuk presentasi

### Demo 1: Aplikasi berjalan
1. `docker compose up -d --build` lalu `docker compose ps`.
2. Buka http://localhost:8080, lalu **Register** dengan username baru. Coba juga isi Confirm Password berbeda: muncul pesan error.
3. **Login**, dan dashboard menampilkan *"Selamat datang, \<username\>"*.
4. Tunjukkan data tersimpan di database, dengan password dalam bentuk hash (bukan teks asli).
   Buka tabel `users` di TablePlus (lihat bagian berikutnya), atau lewat terminal:
   ```bash
   docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT id, username, password_hash FROM users;"'
   ```

### Demo 2: Load balancer
1. Di dashboard, perhatikan kode container besar di sebelah kiri: **WEB1** dengan dinding **biru**.
2. Tekan refresh berkali-kali. Halaman bergantian **WEB1 (biru) → WEB2 (kuning) → WEB1 → …**
   tetapi pengguna **tetap login**, karena sesi disimpan di database yang dipakai bersama.
3. Lihat log kedua container bergantian menerima request:
   ```bash
   docker compose logs -f web1 web2
   ```
   (tekan `Ctrl+C` untuk keluar)
4. **Failover**: matikan satu container, dan aplikasi tetap jalan karena semua request dialihkan ke web2:
   ```bash
   docker compose stop web1
   ```
   Refresh browser: sekarang selalu WEB2 (kuning). Hidupkan lagi, dan dalam beberapa detik web1 kembali mendapat giliran:
   ```bash
   docker compose start web1
   ```

### Demo 3: Volume (data tidak hilang)
1. Pastikan sudah ada user yang terdaftar.
2. Hapus semua container:
   ```bash
   docker compose down
   docker volume ls          # volume afl2-microservice_db-data masih ada
   ```
3. Jalankan lagi: `docker compose up -d`.
4. Login dengan user yang tadi, dan **berhasil**. Data aman karena tersimpan di volume, bukan di dalam container.

### Demo 4: Network
1. Lihat container apa saja di setiap network:
   ```bash
   docker network inspect afl2-microservice_frontend --format '{{range .Containers}}{{.Name}} {{end}}'
   docker network inspect afl2-microservice_backend  --format '{{range .Containers}}{{.Name}} {{end}}'
   ```
2. Web **bisa** menghubungi database (satu network `backend`):
   ```bash
   docker compose exec web1 ping -c1 db
   ```
3. Load balancer **tidak bisa** menghubungi database (beda network), sehingga hasilnya `bad address 'db'`:
   ```bash
   docker compose exec lb ping -c1 db
   ```
4. Port database hanya dibuka di `127.0.0.1` (lihat `ports:` service `db`), jadi hanya laptop ini
   yang bisa menyambung ke database. Komputer lain di jaringan tidak bisa.

## Catatan teknis singkat

- **Password** di-hash dengan `scrypt` bawaan Node.js plus salt acak. Yang disimpan hanya hash-nya.
- **Username** tidak membedakan huruf besar/kecil: `Budi` dan `budi` dianggap sama (unique index di `lower(username)`).
- **Tampilan** memakai Tailwind CSS yang dikompilasi saat `docker build` (tahap pertama `web/Dockerfile`).
  Font juga disimpan di dalam image, jadi tampilan tetap utuh tanpa internet. Tailwind sendiri tidak
  ikut ke image final.
- **Healthcheck**: `db` dicek dengan `pg_isready`, sedangkan `web1`/`web2` dengan endpoint `/health` (sekaligus mengecek koneksi ke database).
  Urutan start: db sehat → web1 & web2 sehat → lb jalan.
- **`init.sql`** hanya dijalankan saat volume masih kosong. Kalau mengubah `init.sql`, jalankan `docker compose down -v` lalu `up` lagi.
