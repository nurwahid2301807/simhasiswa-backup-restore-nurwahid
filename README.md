# SIMHASISWA — Sistem Pendataan Mahasiswa dengan Backup & Restore Aman

Proyek UAS Keamanan Informasi — No. 35: **Implementasi Sistem Backup dan Restore Aman di Firebase**

Studi kasus: sistem pendataan mahasiswa (NIM, Nama, Program Studi, Semester, Email, No. HP)
yang dilengkapi mekanisme backup dan restore data secara aman.

Stack: HTML + CSS + JavaScript (vanilla) + Firebase Authentication + Firebase Firestore.

---

## 1. Fitur

- Login Admin (Firebase Authentication)
- Otorisasi admin via Firestore (`admins` collection) + Security Rules
- CRUD data mahasiswa (Tambah, Edit, Hapus, Lihat realtime) — NIM dipakai sebagai kunci unik
- Backup manual → file JSON diunduh ke perangkat
- **Auto-backup** → snapshot otomatis tersimpan ke Firestore setiap ada perubahan data (tambah/edit/hapus), tanpa perlu klik tombol
- Restore dari file JSON, ATAU restore cepat dari riwayat snapshot otomatis
- Simulasi kehilangan data (tombol "Hapus Semua Data") untuk keperluan pengujian skenario restore
- HTTPS otomatis (bawaan Firebase Hosting / platform hosting modern)

---

## 2. Setup Firebase

1. Buka [Firebase Console](https://console.firebase.google.com) → **Add project**.
2. Di project baru, buka **Build → Authentication → Get Started** → aktifkan sign-in method **Email/Password**.
3. Buka **Build → Firestore Database → Create database** → pilih mode **Production**.
4. Buka **Project settings (ikon gerigi) → General → Your apps → Web (`</>`)**.
   Daftarkan app, lalu salin objek `firebaseConfig` yang muncul.
5. Tempel config tersebut ke `js/firebase-config.js` (gantikan nilai placeholder).

### Membuat akun admin pertama

1. Di **Authentication → Users → Add user**, buat 1 user (email + password) sebagai admin.
2. Salin **User UID** milik user tersebut.
3. Di **Firestore Database → Start collection**, buat collection bernama `admins`.
4. Buat dokumen baru dengan **Document ID = UID admin tadi**, isi field bebas misalnya `{ role: "admin" }`.

Ini yang membuat sistem hanya mengizinkan admin (bukan sembarang user) untuk login ke dashboard — sesuai prinsip *Authentication* (siapa Anda) dan *Authorization* (apa yang boleh Anda lakukan).

### Menerapkan Security Rules

1. Buka **Firestore Database → Rules**.
2. Salin isi file `firestore.rules` dari project ini, tempel, lalu **Publish**.

Rules ini memastikan hanya UID yang terdaftar di collection `admins` yang bisa membaca/menulis collection `data` dan `backups` — meniadakan akses ilegal walau seseorang tahu struktur database.

> Kalau sebelumnya kamu sudah pernah publish rules versi lama (tanpa collection `backups`), **wajib publish ulang** rules yang baru ini, karena ada tambahan aturan untuk collection `backups`.

### Cara kerja Auto-Backup

Setiap kali admin menambah, mengedit, atau menghapus data mahasiswa, sistem otomatis:
1. Mengambil seluruh isi collection `data` saat itu
2. Menyimpannya sebagai satu dokumen snapshot baru di collection `backups`, lengkap dengan cap waktu
3. Menghapus snapshot terlama jika sudah lebih dari 15 titik (supaya database tidak membengkak)

Admin bisa melihat daftar riwayat snapshot di dashboard, dan memilih titik waktu mana pun untuk **restore instan** tanpa perlu mencari file JSON.

**Catatan analisis risiko:** karena snapshot auto-backup disimpan di project Firebase yang sama dengan data utama, mekanisme ini efektif untuk memulihkan dari *human error* (salah edit/hapus), tapi tidak melindungi dari kegagalan total di sisi Firebase/Google Cloud. Karena itu, backup manual ke file JSON (disimpan di luar Firebase) tetap dipertahankan sebagai lapisan mitigasi kedua — prinsip *defense in depth* / tidak menaruh semua salinan di satu tempat.

---

## 3. Menjalankan secara lokal

Karena ini static site (tanpa build tool), cukup jalankan local server, misalnya:

```bash
# Opsi 1: pakai Python
python3 -m http.server 5500

# Opsi 2: pakai extension "Live Server" di VS Code
```

Lalu buka `http://localhost:5500`.

> Catatan: membuka `index.html` langsung lewat `file://` bisa menyebabkan error CORS pada Firebase SDK, jadi selalu jalankan lewat local server.

---

## 4. Deploy ke Hosting Gratis

**Opsi A — Firebase Hosting (paling menyatu dengan project):**
```bash
npm install -g firebase-tools
firebase login
firebase init hosting     # pilih project, public directory = folder ini (root)
firebase deploy
```

**Opsi B — Vercel / Netlify:**
Push project ini ke GitHub, lalu import repository di [vercel.com](https://vercel.com) atau [netlify.com](https://netlify.com) sebagai static site (tanpa build command).

Semua opsi di atas otomatis menyediakan **HTTPS**.

---

## 5. Skenario Pengujian (untuk laporan BAB V)

| No | Skenario | Cara Uji | Hasil yang Diharapkan |
|----|----------|----------|------------------------|
| 1 | Tambah data mahasiswa | Isi form (NIM, Nama, dst) di dashboard, klik "Tambah Mahasiswa" | Data muncul di tabel & Firestore |
| 2 | Backup | Klik "Backup Database" | File `backup_....json` terunduh, berisi semua data |
| 3 | Hapus data (simulasi data loss) | Klik "Hapus Semua Data" | Tabel kosong, data hilang dari Firestore |
| 4 | Restore | Upload file backup, klik "Restore dari File" | Semua data kembali seperti sebelum dihapus |
| 5 | Akses tanpa login | Buka `dashboard.html` langsung tanpa login | Otomatis redirect ke halaman login |
| 6 | Akses non-admin | Login dengan akun yang bukan admin (tidak ada di collection `admins`) | Login ditolak / logout otomatis |
| 7 | HTTPS | Buka URL hasil deploy | URL menggunakan `https://` |
| 8 | Security Rules | Coba akses Firestore tanpa login via browser console / Postman | Request ditolak (`permission-denied`) |

Screenshot dari tiap langkah di atas bisa langsung dipakai sebagai bukti pengujian di laporan.

---

## 6. Analisis Risiko (referensi BAB V/VI)

| Risiko | Dampak | Mitigasi yang Diterapkan |
|--------|--------|---------------------------|
| Database terhapus / rusak | Kehilangan data operasional | Fitur backup manual ke file JSON + fitur restore |
| Human error (salah hapus/edit) | Data tidak akurat | Konfirmasi (`confirm()`) sebelum hapus, backup rutin |
| Akses ilegal ke data | Kebocoran / pencurian data | Firebase Authentication + Firestore Security Rules berbasis `admins` collection |
| Kredensial admin bocor | Penyalahgunaan akses admin | Auth guard di setiap halaman, disarankan tambah 2FA di Firebase Console |
| Man-in-the-middle saat transfer data | Data disadap di jaringan | HTTPS/TLS otomatis dari Firebase Hosting/Vercel/Netlify |
| File backup hilang/tidak sengaja terhapus | Restore tidak bisa dilakukan | Disarankan admin menyimpan salinan backup di lokasi terpisah (cloud storage pribadi/eksternal) |

---

## 7. Struktur Project

```
project/
├── index.html            # Halaman login
├── dashboard.html         # Dashboard admin (CRUD + backup/restore)
├── css/
│   └── style.css
├── js/
│   ├── firebase-config.js # Konfigurasi Firebase (ISI SENDIRI)
│   ├── auth.js             # Login, logout, auth guard
│   ├── crud.js              # Tambah/edit/hapus/lihat data
│   └── backup-restore.js    # Backup ke JSON & restore dari JSON
├── firestore.rules        # Security rules Firestore
└── README.md
```

---

## 8. Catatan Keamanan yang Bisa Dicantumkan di Laporan

1. **Authentication** — Firebase Authentication (email/password) memverifikasi identitas admin sebelum akses diberikan.
2. **Authorization** — Firestore Security Rules memastikan hanya UID yang eksplisit terdaftar di collection `admins` yang boleh membaca/menulis data, menerapkan prinsip *least privilege*.
3. **Backup & Restore** — Backup dilakukan secara manual (on-demand) ke file JSON lokal, memberi admin kendali penuh dan salinan offline di luar cloud (mitigasi terhadap kegagalan cloud provider).
4. **Enkripsi in-transit** — Seluruh komunikasi ke Firebase (Auth & Firestore) berjalan lewat HTTPS/TLS secara default oleh SDK.
5. **Enkripsi at-rest** — Google Cloud/Firebase mengenkripsi data yang tersimpan di server secara default (bisa disebutkan sebagai bagian keamanan platform).
6. **Validasi input & escaping** — Data yang ditampilkan ke tabel di-escape (`escapeHtml`) untuk mencegah serangan XSS dari input pengguna.
