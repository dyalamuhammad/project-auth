# Project Auth

Sistem authentication untuk aplikasi internal tim kecil. Backend Go + PostgreSQL, frontend Next.js, semuanya dijalankan dengan Docker Compose.

## Fitur

**Kebutuhan minimum**

- Register (email, username, password), login dengan email atau username, logout
- Halaman profil (hanya setelah login)
- Role `user` dan `admin`; admin melihat daftar seluruh user
- Maksimal 2 sesi aktif per akun; login ketiga mengakhiri sesi terlama
- Admin dapat force logout user lain
- Migrasi DB dan akun admin pertama otomatis

**Fitur tambahan**

- User dapat melihat daftar sesi aktifnya sendiri dan mencabut sesi tertentu
- Admin melihat jumlah sesi aktif tiap user
- Rate limit login: 5 kali gagal per login dalam 15 menit (HTTP 429)
- Validasi input (format email, username, password huruf+angka, batas body 1 MB)
- UI responsif tanpa library tambahan (satu file CSS global): halaman login dan register berbentuk kartu, navbar dengan avatar dan badge role, serta pesan error dan sukses yang jelas
- Halaman profil menampilkan sesi aktif dengan perangkat yang mudah dibaca (misalnya "Chrome di Windows") dan penanda "Sesi ini"
- Halaman admin punya pencarian user (username atau email), badge role, dan tombol force logout yang nonaktif jika user tidak punya sesi aktif

## Cara menjalankan

```bash
git clone https://github.com/dyalamuhammad/project-auth
cd project-auth
cp .env.example .env
docker compose up -d --build
```

- Frontend: http://localhost:3000
- Backend: http://localhost:8080

**Admin pertama** (dibuat otomatis, nilainya dari `.env`):

- Username: `admin` / Email: `admin@example.com`
- Password: `Admin12345!`

## Endpoint

| Method | Path                       | Akses  | Keterangan                                   |
| ------ | -------------------------- | ------ | -------------------------------------------- |
| GET    | `/health`                  | publik | Status server dan DB                         |
| POST   | `/auth/register`           | publik | Daftar akun                                  |
| POST   | `/auth/login`              | publik | Login (`login` = email/username, `password`) |
| POST   | `/auth/logout`             | login  | Akhiri sesi saat ini                         |
| GET    | `/me`                      | login  | Data profil sendiri                          |
| GET    | `/me/sessions`             | login  | Daftar sesi aktif sendiri                    |
| DELETE | `/me/sessions/{id}`        | login  | Cabut satu sesi sendiri                      |
| GET    | `/admin/users`             | admin  | Daftar seluruh user                          |
| POST   | `/admin/users/{id}/logout` | admin  | Force logout (hapus semua sesi user)         |

Token dikirim lewat cookie `session` (httpOnly) atau header `Authorization: Bearer <token>`.

## Keputusan teknis

- **Sesi opaque di database, bukan JWT.** Token dicek ke tabel `sessions` di setiap request, sehingga logout dan force logout langsung berlaku.
- **Token acak 32 byte**; yang disimpan di DB hanya hash SHA-256-nya.
- **Batas 2 sesi dalam satu transaksi** dengan `SELECT ... FOR UPDATE` pada baris user, agar login paralel tidak melewati batas.
- **Migrasi SQL di-embed** ke binary (`golang-migrate`) dan dijalankan saat backend start.
- **Admin di-seed dari `.env`** secara idempotent (`ON CONFLICT DO NOTHING`).
- **Frontend memproxy `/api/*` ke backend** (`next.config.js`), sehingga cookie same-origin.
- Router `chi`, driver `pgx`, hashing `bcrypt`.
- **Frontend tanpa library UI.** Styling memakai satu file CSS (`frontend/styles/globals.css`) agar dependensi minimal dan build Docker tetap ringan.

## Penggunaan AI

- **Claude (Anthropic):** merancang arsitektur, menulis kode backend (Go) dan frontend (Next.js), debugging build Docker, dan menyusun README.
- **ChatGPT (OpenAI):** Memberikan konsultasi teknis terkait Docker dan Docker Compose, membantu konfigurasi koneksi PostgreSQL dengan pgAdmin, menjelaskan workflow development menggunakan container, troubleshooting environment, serta memberikan arahan terkait konfigurasi Hot Reload.
- **Qwen:** membuat skeleton awal Docker (kemudian diganti total).

Seluruh kode sudah saya baca, jalankan, dan uji sendiri.

## Catatan Implementasi

**1. Bagaimana kata sandi disimpan, dan mengapa?**
Kata sandi di-hash dengan bcrypt (`bcrypt.GenerateFromPassword`, cost default 10) di `Register` pada `backend/internal/handler/auth.go`, dan hanya `password_hash` yang disimpan di tabel `users`. Bcrypt dipilih karena sengaja lambat dan otomatis memakai salt acak per password, sehingga brute force dan rainbow table mahal. Panjang password dibatasi maksimal 72 karakter karena itu batas input bcrypt. Token sesi juga tidak disimpan mentah: hanya hash SHA-256-nya (`store.HashToken`) yang masuk ke DB.

**2. Bagaimana sesi didefinisikan, dan di mana batas 2 sesi ditegakkan?**
Sesi adalah satu baris di tabel `sessions` yang dibuat saat login berhasil, dikenali lewat token acak yang hash-nya disimpan di kolom `token_hash`, dan valid selama `expires_at > now()`. Validitas dicek di setiap request oleh `store.FindUserByToken`, dipanggil dari middleware `Auth`. Batas 2 sesi ditegakkan di `store.CreateSession` (`backend/internal/store/store.go`): dalam satu transaksi baris user dikunci, sesi baru di-insert, lalu semua sesi di luar `MaxSessions` (2) terbaru dihapus.

**3. Apa yang terjadi jika token atau sesi dicuri, dan apa yang bisa dilakukan admin?**
Pencuri bisa bertindak sebagai korban sampai sesi dihapus atau kedaluwarsa (default 24 jam), karena token tidak terikat ke IP atau perangkat. Mitigasinya: cookie `httpOnly` menyulitkan pencurian lewat XSS, dan kebocoran DB tidak membocorkan token karena hanya hash yang tersimpan. Pemilik akun bisa mencabut sesi asing lewat `DELETE /me/sessions/{id}`. Admin bisa memanggil `POST /admin/users/{id}/logout` (`Admin.ForceLogout`, memakai `store.DeleteUserSessions`) sehingga semua sesi user langsung tidak berlaku. Namun jika yang dicuri adalah password, pencuri bisa login lagi, dan karena batas 2 sesi, login itu bisa menendang sesi korban.

**4. Dua kekurangan yang saya sadari**
(a) Rate limiter (`backend/internal/ratelimit/limiter.go`) hanya di memori dan per login, bukan per IP; ia reset saat backend restart dan tidak jalan benar jika backend dijalankan lebih dari satu instance. (b) Cookie tidak memakai flag `Secure` karena aplikasi berjalan di HTTP, dan tidak ada token CSRF (hanya `SameSite=Lax`). Selain itu belum ada ganti/reset password dan verifikasi email.

**5. Jika diminta fitur "keluar dari seluruh perangkat", bagian kode mana yang diubah?**
Fungsi store-nya sudah ada: `store.DeleteUserSessions` (dipakai force logout admin). Yang perlu ditambah: handler `LogoutAll` di `backend/internal/handler/session.go` yang memanggil `h.store.DeleteUserSessions(ctx, user.ID)` lalu menghapus cookie, dan satu route `r.Post("/auth/logout-all", authH.LogoutAll)` di grup auth pada `backend/cmd/server/main.go`. Di frontend cukup menambah satu tombol di `components/Layout.js`.
