# Project Index — Ruang DTO (Tiket - UAT)

## Tech Stack
- **Framework & UI**: Next.js 15 (App Router), React 19, TypeScript 5.7, Tailwind CSS 3.4, Lucide React
- **Auth & Validation**: `jose` (JWT session cookie), `bcryptjs`, `zod`
- **Storage & Integration**: `googleapis` (Google Sheets & Drive), local JSON fallback (`data/local-db.json`)
- **Testing & Deploy**: Vitest (`vitest run`), Netlify (`netlify.toml`)

## Entry Points
- `src/middleware.ts` — Proteksi sesi JWT untuk route `/dto/*` dan `/api/dto/*` (kecuali `/dto/login`)
- `src/app/layout.tsx` — Root layout, metadata aplikasi, dan tema global
- `src/app/page.tsx` — Halaman publik form pengajuan permintaan tiket DTO & pelacakan status
- `src/app/u/[id]/page.tsx` — Halaman publik review & persetujuan UAT pemohon per tiket
- `src/app/dto/page.tsx` — Dashboard harian (Today) workspace internal tim DTO
- `src/lib/repo/index.ts` — Factory repository (`getRepo()`): pilih `GoogleSheetsRepository` (`DATA_SOURCE=sheets`) atau `LocalJsonRepository`

## Peta Folder & File Penting

### Root Config & Docs
- `package.json` — Daftar dependensi dan script (`dev`, `build`, `lint`, `test`, `sheets:*`)
- `next.config.ts` — Konfigurasi Next.js
- `tailwind.config.ts` — Konfigurasi Tailwind CSS
- `tsconfig.json` — Konfigurasi compiler TypeScript & path alias `@/*`
- `vitest.config.ts` — Konfigurasi runner unit test Vitest
- `netlify.toml` — Konfigurasi build dan deployment Netlify
- `.env.example` — Template variabel environment aplikasi
- `HANDOFF.md` — Catatan status proyek, keputusan terkunci, dan langkah lanjut

### `src/app/dto/` — Halaman Internal DTO
- `src/app/dto/login/page.tsx` — Halaman login internal tim DTO
- `src/app/dto/page.tsx` — Dashboard harian (Today) tugas & verifikasi cepat
- `src/app/dto/verifikasi/page.tsx` — Halaman antrean verifikasi tiket masuk
- `src/app/dto/requests/page.tsx` — Daftar dan pengelolaan seluruh permintaan tiket
- `src/app/dto/new/page.tsx` — Form pembuatan tiket baru dari internal DTO
- `src/app/dto/kanban/page.tsx` — Board Kanban status tiket (`Verifikasi` hingga `Selesai`)
- `src/app/dto/tickets/[id]/page.tsx` — Halaman detail tiket, log, sub-task, dan UAT
- `src/app/dto/recap/page.tsx` — Halaman Rekapan DTO, Edit Master, & Import dari Tiket
- `src/app/dto/workload/page.tsx` — Halaman analitik Workload tim DTO (`By Request` / `By Rekapan`)
- `src/app/dto/users/page.tsx` — Manajemen akun pengguna internal DTO

### `src/app/api/` — Route Handlers
- `src/app/api/auth/` (`login`, `logout`, `me`) — Autentikasi login/logout & profil sesi user DTO
- `src/app/api/dto/tickets/route.ts` — List & buat tiket internal DTO
- `src/app/api/dto/tickets/[id]/route.ts` — Baca, ubah, & hapus detail tiket tertentu
- `src/app/api/dto/tickets/[id]/transition/route.ts` — Eksekusi transisi status workflow tiket
- `src/app/api/dto/tickets/[id]/tasks/route.ts` — Tambah & list sub-task pada tiket
- `src/app/api/dto/tickets/[id]/tasks/[taskId]/route.ts` — Update & hapus sub-task tiket
- `src/app/api/dto/recap/route.ts` — List & tambah data rekapan DTO
- `src/app/api/dto/recap/[id]/route.ts` — Update & hapus baris rekapan DTO
- `src/app/api/dto/recap/csv/route.ts` — Export data rekapan DTO ke format CSV
- `src/app/api/dto/master-recap/route.ts` — Baca/simpan opsi master rekapan (`MASTER_REKAP` / JSON lokal)
- `src/app/api/dto/notifications/route.ts` — Ambil & hapus notifikasi user DTO
- `src/app/api/dto/notifications/read/route.ts` — Tandai notifikasi sebagai sudah dibaca
- `src/app/api/dto/users/route.ts` — List & tambah user DTO
- `src/app/api/dto/users/[nik]/route.ts` — Update profil, role, & avatar Base64 user DTO
- `src/app/api/public/form-config/route.ts` — Konfigurasi opsi form pengajuan publik
- `src/app/api/public/tickets/route.ts` — Submit pengajuan tiket publik & pencarian tiket
- `src/app/api/public/tickets/[id]/route.ts` — Ambil data publik tiket untuk pelacakan & UAT
- `src/app/api/public/tickets/[id]/uat/[itemId]/route.ts` — Update status item UAT oleh pemohon
- `src/app/api/public/tickets/[id]/uat-decision/route.ts` — Kirim keputusan akhir UAT (Setuju / Revisi)
- `src/app/api/public/upload/route.ts` — Upload lampiran pengajuan ke penyimpanan lokal atau Drive
- `src/app/api/uploads/[filename]/route.ts` — Penyajian file lampiran lokal

### `src/components/` — Komponen UI
- `src/components/DtoShell.tsx` — Layout sidebar/navigasi internal DTO, Sync Data Sheets, & upload/hapus avatar
- `src/components/NotificationBell.tsx` — Dropdown lonceng notifikasi & aksi baca/hapus
- `src/components/ThemeToggle.tsx` — Tombol pengubah tema terang/gelap
- `src/components/RuangDtoLogo.tsx` — Komponen logo SVG Ruang DTO
- `src/components/ModernSelect.tsx` — Dropdown select kustom dengan dukungan pencarian, clearable, & input kustom
- `src/components/DateRangeFilter.tsx` — Filter rentang tanggal untuk daftar tiket, rekapan, & workload
- `src/components/PeriodDateFilter.tsx` — Dropdown gabungan filter bulan & rentang tanggal untuk Rekapan DTO
- `src/components/ColumnFilterPopover.tsx` — Popover filter per kolom tabel (Include/Exclude) berbasis portal
- `src/components/MultiLinkInput.tsx` — Input dinamis multi-tautan URL
- `src/components/TicketStubCard.tsx` — Kartu ringkasan tiket untuk daftar & Kanban
- `src/components/VerifyTicketModal.tsx` — Modal verifikasi, penjadwalan, tunda, atau tolak tiket
- `src/components/EditRequestModal.tsx` — Modal sunting detail permintaan tiket
- `src/components/RecapFormModal.tsx` — Modal tambah/edit entri rekapan DTO
- `src/components/MasterRecapModal.tsx` — Modal edit daftar opsi master rekapan DTO
- `src/components/AddToRecapConfirmModal.tsx` — Modal konfirmasi impor tiket ke rekapan DTO
- `src/components/WorkloadActivityChart.tsx` — Visualisasi grafik batang & donat beban kerja tim DTO

### `src/lib/` — Utilitas & Logika Bisnis
- `src/lib/auth.ts` — Pembuatan/verifikasi token JWT sesi & helper autentikasi
- `src/lib/workflow.ts` — Aturan transisi status tiket, label status, kategori tugas, & link UAT
- `src/lib/form-templates.ts` — Konstanta opsi default form pengajuan & master rekapan
- `src/lib/master-data.ts` — Baca/simpan opsi master rekapan (Google Sheets & lokal)
- `src/lib/notifications.ts` — Pembentukan & pengelolaan payload notifikasi
- `src/lib/date-filter.ts` — Helper rentang tanggal & filter tiket berbasis tanggal
- `src/lib/holidays.ts` — Daftar hari libur untuk perhitungan hari kerja
- `src/lib/response-time.ts` — Perhitungan waktu respons & SLA tiket
- `src/lib/workload-chart.ts` — Agregasi data statistik & chart halaman Workload
- `src/lib/recap-prompt.ts` — Helper pencocokan & prompt konfirmasi impor tiket ke rekapan
- `src/lib/recap-table.ts` — Helper filter rentang tanggal, pencarian, & sorting kolom tabel Rekapan DTO
- `src/lib/upload-validation.ts` — Validasi ukuran, tipe, & serialisasi metadata lampiran
- `src/lib/excel-units.ts` — Daftar/utilitas unit kerja dari template Excel
- `src/lib/drive-client.ts` — Klien upload file ke Google Drive
- `src/lib/clipboard.ts` — Helper salin teks ke clipboard
- `src/lib/ui-colors.ts` — Pemetaan warna badge status, prioritas, & kategori UI
- `src/lib/use-dialog-a11y.ts` — Hook aksesibilitas fokus & keyboard untuk modal/dialog
- `src/lib/use-dto-workspace.ts` — Hook fetch & sinkronisasi state workspace internal DTO

### `src/lib/repo/` — Lapisan Akses Data
- `src/lib/repo/index.ts` — Selector implementasi repository aktif (`local` vs `sheets`)
- `src/lib/repo/types.ts` — Interface kontrak `DataRepository`
- `src/lib/repo/local-repo.ts` — Implementasi repository berbasis file JSON lokal
- `src/lib/repo/sheets-client.ts` — Klien koneksi, cache tab, & skema Google Sheets API
- `src/lib/repo/sheets-repo.ts` — Implementasi repository berbasis Google Sheets

### `src/lib/__tests__/` — Unit Tests (Vitest)
- `src/lib/__tests__/workflow.test.ts` — Pengujian aturan transisi & helper workflow
- `src/lib/__tests__/date-and-form.test.ts` — Pengujian filter tanggal & template form
- `src/lib/__tests__/master-data.test.ts` — Pengujian baca/tulis master rekapan
- `src/lib/__tests__/notifications.test.ts` — Pengujian logika notifikasi
- `src/lib/__tests__/recap-prompt.test.ts` — Pengujian logika impor tiket ke rekapan
- `src/lib/__tests__/recap-table.test.ts` — Pengujian filter tanggal & sorting tabel Rekapan DTO
- `src/lib/__tests__/response-time.test.ts` — Pengujian perhitungan waktu respons
- `src/lib/__tests__/upload-validation.test.ts` — Pengujian validasi & parsing lampiran
- `src/lib/__tests__/workload-chart.test.ts` — Pengujian agregasi data grafik workload

### `src/types/` — Tipe Domain
- `src/types/domain.ts` — Definisi tipe domain inti (tiket, status, UAT, rekapan, user, notifikasi)

### `scripts/`, `data/`, & `public/`
- `scripts/init-sheets.ts` — Inisialisasi tab dan header Google Sheets
- `scripts/seed-master-rekap.ts` — Seeding data awal tab `MASTER_REKAP` di Google Sheets
- `scripts/export-master-xlsx.ts` — Export data master ke file Excel
- `scripts/fix-start-work-logs.ts` — Backfill catatan log `START_WORK` lama agar menampilkan nama PIC pelaksana
- `data/` — Penyimpanan database JSON lokal (`local-db.json`), file upload (`uploads/`), dan template Excel
- `public/ruang-dto-header.webp` — Aset gambar header publik Ruang DTO
