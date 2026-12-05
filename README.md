# Lemurion Edubot

Situs belajar robotika dari **Lemurion Robotics**: kursus *Lab Robotika Tanpa Lab*
(ROS 2 Jazzy + Gazebo Harmonic, berbasis simulasi) dalam Bahasa Indonesia dan Inggris.

- Modul 0–2: terbuka untuk semua orang.
- Modul 3–11 + proyek akhir: **gratis dengan akun** (Firebase Authentication). Teks lengkapnya
  disimpan di Firestore dan hanya bisa dibaca pengguna yang sudah masuk, memverifikasi email,
  dan mengisi profil.

Dibangun dengan [Astro](https://astro.build) sebagai situs statis; di-hosting di Firebase Hosting:
https://lemurion-edubot.web.app

## Susunan folder

Repo ini membaca materi dari dua repo saudara di folder induk yang sama:

```
Lemurion_robotics/
├── lemurion-edubot/            ← repo ini (situs)
├── robotika-tanpa-lab/         ← publik: Modul 0–2 + semua kode (MIT)
└── robotika-tanpa-lab-kursus/  ← privat: teks Modul 3–11, petunjuk latihan, solusi
```

Lokasi lain? Atur `RTL_PUBLIK` dan `RTL_KURSUS`.

## Menjalankan di laptop

```bash
npm install
npm run dev            # http://localhost:4321
npm run build          # hasil ke dist/
```

## Menerbitkan

| Perintah | Fungsi |
|---|---|
| `npm run aturan` | Kirim `firestore.rules` ke Firebase |
| `npm run unggah-konten` | Render teks terkunci dan unggah ke Firestore (`-- --cek` = hanya cek ukuran) |
| `npm run deploy` | build + unggah konten + kirim situs dan aturan ke Firebase Hosting/Firestore |
| `npm run ekspor-pengguna` | CSV pengguna yang **setuju** menerima email info (untuk alat email marketing) |

`unggah-konten` dan `ekspor-pengguna` butuh kunci *service account* Firebase di
`~/.lemurion/lemurion-edubot-admin.json` (atau `GOOGLE_APPLICATION_CREDENTIALS`).
**Jangan pernah menaruh kunci itu di dalam repo.**

## Isi penting

| Berkas | Isi |
|---|---|
| `src/lib/sumber.ts` | Dari mana tiap halaman dibaca; halaman mana yang terkunci |
| `src/lib/markdown.ts` | Markdown → HTML pelajaran (kepala halaman, tautan, kotak tips, kode) |
| `src/lib/kurikulum.ts` | Daftar modul, judul EN, ringkasan |
| `src/i18n/` | Teks antarmuka ID/EN |
| `src/scripts/kunci.ts` | Membuka halaman terkunci setelah login |
| `src/scripts/akun.ts` | Masuk/daftar, verifikasi email, profil, hapus akun |
| `firestore.rules` | Siapa boleh membaca apa (kunci sebenarnya) |

## Lisensi

Kode situs: MIT. Teks pelajaran: lihat repo sumbernya.
