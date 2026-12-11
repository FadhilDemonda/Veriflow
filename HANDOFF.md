# Project Handoff — Ruang DTO (Tiket - UAT)
_Last updated: 2026-12-11 | Branch/Env: `main` (commit `b1ac14d`), Next.js dev port `3001`_

## 1. Current State
- Jenis permintaan `Jotform` dihapus dari form pengajuan (`RequestFormType`); opsi `"JOTFORM"` di `jenis_digital` dipertahankan.
- Form Rekapan DTO (`RecapFormModal`) semua field opsional (`createRecapSchema`) & dropdown mendukung nilai kustom (`ModernSelect` `allowCustom`, `clearable`).
- Modal **Edit Master** (`MasterRecapModal` + `PUT /api/dto/master-recap`) menyimpan opsi master ke tab `MASTER_REKAP` (Sheets) atau `data/master-recap.json` (lokal).
- Modal **Import dari Tiket** default filter **PIC Saya** (+ opsi **Semuanya**) dan menampilkan badge `✓ Sudah di Rekapan (Nx)` & `Maintenance Nx`.
- Kanban: urutan kolom `Verifikasi → Ditunda → Ditolak → Dikerjakan → Menunggu UAT → Revisi → Selesai`; kartu menampilkan prioritas, tenggat, dan `avatar_url`.
- Halaman **Workload** (`/dto/workload`): filter `By Request` / `By Rekapan`, `Semua / Sprint / Projek`, rentang tanggal; ringkasan 5 card, bar chart perbandingan, donut chart per user, detail tugas.
- Sidebar: **Sync Data Sheets** in-place tanpa full reload, upload/hapus PP Base64 (`256×256`, `avatar_url`), serta hapus notifikasi satuan/semua (`DELETE /api/dto/notifications`).

## 2. Locked Decisions & Constraints
- `avatar_url` disimpan sebagai Base64 Data URL (`<= 50.000` karakter) di kolom `avatar_url` tab `users` Google Sheets agar kompatibel dengan Netlify tanpa storage eksternal.
- Workload `Belum Selesai` hanya menghitung `IN_PROGRESS`, `UAT_REVIEW`, `REVISION`; `SUBMITTED`, `ON_HOLD`, `REJECTED` dipisah di card ringkasan atas.
- Pada Windows PowerShell, jalankan `npm`/`npx` via `cmd /c` (execution policy memblokir `.ps1`).

## 3. Known Issues / Edge Cases
- Tab `users` di Google Sheets perlu memiliki header kolom `avatar_url` agar foto profil tersimpan ke Sheets.
- Port `3000` sedang dipakai proses `20860`, sehingga dev server berjalan di `http://localhost:3001`.

## 4. Next Concrete Steps
1. Verifikasi header kolom `avatar_url` di tab `users` Google Sheets pada environment production/Netlify.
2. Uji visual halaman `/dto/workload` (mode `By Request` dan `By Rekapan`) dengan data real Sheets.

## 5. Key Files
- `src/app/dto/workload/page.tsx` — Halaman Workload Tim DTO
- `src/app/dto/recap/page.tsx` — Halaman Rekapan DTO, Edit Master, & Import dari Tiket
- `src/components/DtoShell.tsx` — Sidebar, Sync Data Sheets in-place, & upload/hapus avatar
- `src/components/MasterRecapModal.tsx` — Modal edit master pilihan rekapan
- `src/components/NotificationBell.tsx` — Dropdown notifikasi + hapus satuan/semua
- `src/lib/master-data.ts` — Baca/simpan master rekapan (Sheets & lokal)
