# Data Uji Impor Siswa — AbsenQR

Berkas contoh untuk menguji fitur **Impor Data Siswa** (`POST /api/siswas/import` dan `/import/preview`).

Dibuat sesuai aturan validasi di `backend/app/Http/Controllers/Api/SiswaController.php`.

## Format kolom (header wajib, huruf besar/kecil bebas)

| Kolom | Alias yang diterima | Aturan |
|---|---|---|
| `NIS` | nis | Wajib, unik |
| `NISN` | nisn | Wajib, **tepat 10 digit angka**, unik |
| `Nama` | nama, nama siswa | Wajib |
| `Jenis Kelamin` | jenis kelamin, jk | `L` / `P` (juga menerima `Laki-laki`, `Perempuan`) |
| `Nama Wali` | nama wali, wali | Wajib |
| `WhatsApp Wali` | whatsapp wali, wa wali, no wa | Angka, diawali `0`, total 10–15 digit. Awalan `62` otomatis diubah ke `0` |
| `Kelas` | kelas, rombel | Harus sama dengan nama kelas di tahun ajaran aktif (spasi berlebih & huruf kecil dinormalisasi) |

Kelas yang ada di database saat ini: **VII A, VII B, VII C, VIII A, VIII B, VIII C, IX A, IX B, IX C, IX D**.

## Daftar berkas

| Berkas | Isi | Hasil yang diharapkan |
|---|---|---|
| `data-siswa-valid-40` | 40 siswa baru, tersebar di 10 kelas | valid **40**, invalid **0** |
| `data-siswa-invalid-11` | 11 baris, tiap baris 1 kesalahan | valid **0**, invalid **11** |
| `data-siswa-duplikat-3` | 1 baris valid + 2 baris duplikat (NIS & NISN) | valid **1**, invalid **2** |
| `data-siswa-campuran-8` | 5 valid + 3 invalid | valid **5**, invalid **3** |

Masing-masing tersedia dalam `.xlsx` dan `.csv`.

## Catatan

- Impor hanya bisa dilakukan oleh akun dengan role **operator** (seed: `rina.wulandari` / `operator123` — cek `DatabaseSeeder`).
- Harus ada **tahun ajaran aktif**.
- Setelah impor berhasil, setiap siswa otomatis mendapat **Kartu QR**.
- `data-siswa-valid-40` memakai NIS `2607101`–`2607116`, `2508101`–`2508113`, `2409101`–`2409111` dan NISN `0142710xxx`, `0132710xxx`, `0122710xxx` — aman, tidak bentrok dengan data seed.
- Untuk mengulang tes `data-siswa-valid-40`, hapus dulu siswa hasil impor sebelumnya (atau ubah NIS/NISN-nya), karena NIS/NISN harus unik.
- `data-siswa-campuran-8` sengaja memakai ` vii  b ` dan WA `6281234567303` untuk menguji normalisasi kelas dan nomor WhatsApp.
