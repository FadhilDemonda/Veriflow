# Project Handoff — Ruang DTO (Ticket Request, UAT & Workspace)
_Last updated: 2026-12-09 | Env: Next.js 15 (`DATA_SOURCE=local` JSON, Google Sheets ready)_

## 1. Current State
- Server LAN aktif via `npm.cmd run start:lan` (`0.0.0.0:3000`, `http://localhost:3000` & `http://10.10.101.239:3000`).
- Verifikasi terakhir: `npm.cmd test` (**15/15 passed**) dan `npm.cmd run build` berhasil (21 static pages + API routes + middleware; jalankan di luar sandbox untuk `next/font/google`).
- **Tema & Tipografi (`src/app/globals.css`, `src/app/layout.tsx`):** Font `Plus Jakarta Sans` + `JetBrains Mono`; Light Mode memakai sidebar Deep Navy (`#0a1931 → #132c4d`) + gradien latar biru tua kiri → putih kanan; Dark Mode memakai True Dark (`#050507`, `#0a0a0d`, `#111116`) + gradien biru tua tipis dari kiri.
- **Hari Ini (`/dto`) & Kanban (`/dto/kanban`):** Urutan section Hari Ini `Request → Dikerjakan → Revisi` dengan pill counter berwarna; Kanban memakai filter bulan default bulan ini (`getCurrentMonthKey`/`isTicketInMonth`), kolom pastel 5-warna (`Request → Dikerjakan → Menunggu UAT → Revisi → Selesai`), bar `Progress` + `%`, dan avatar PIC.
- **Detail Tiket (`/dto/tickets/[id]`) & Form Publik (`/`):** Hero Card **Rincian Permintaan** (banner biru tua, strip metadata `divide-x`, grid kartu bernomor `01`/`02`), label rincian Indonesia (`FORM_PAYLOAD_LABELS`), banner **Menunggu Review UAT** di atas panel kanan, panel kanan `PIC & Info Pemohon` rata kiri–kanan + kartu siklus UAT `--bg-surface-3`; input **Periode Data** pada `Permintaan Dashboard` menjadi freetext (`period_mode`).
- **A11y & Perf:** `useDialogA11y` (ARIA dialog, `Escape`, focus return) pada modal/drawer, navigasi panah di `ModernSelect`, `htmlFor`/`id` form dinamis, `.grid-canvas::before`, dan cache ringan `useDtoWorkspace`.

## 2. Locked Decisions & Constraints
- **Palet Brand & True Dark:** Pertahankan 5 warna brand (`#0A1931`, `#1A3D63`, `#4A7FA7`, `#B3CFE5`, `#F6FAFD`), sidebar terbalik di Light Mode (`--sb-*`), dan True Dark (`#050507`) di Dark Mode.
- **Transisi Bisnis & Filter:** `IN_PROGRESS → DONE` diblokir untuk `UNIT_REQUEST` (wajib lewat UAT); `isTicketInDateRange` & `isTicketInMonth` memakai tanggal pembuatan tiket (`created_at` / `date_str`).

## 3. Known Issues / Edge Cases
- `data/Form Permintaan DTO dan UAT.xlsx` belum memiliki sheet `Unit` (masih fallback 11 unit di `DEFAULT_UNIT_OPTIONS`).
- `DATA_SOURCE=sheets` belum diuji ke Google Spreadsheet live (butuh kredensial & `npm.cmd run sheets:init`).

## 4. Next Concrete Steps
1. Salin `Form Permintaan DTO dan UAT.xlsx` versi terbaru (dengan sheet `Unit` 54 unit) ke folder `data/`.
2. Jika siap pakai Google Sheets live, isi `.env.local` dengan `DATA_SOURCE=sheets` & kredensial Service Account lalu jalankan `npm.cmd run sheets:init`.
3. Pastikan port TCP `3000` terbuka di Windows Firewall untuk akses laptop lain di jaringan `10.10.x.x`.

## 5. Key Files
- `src/app/globals.css`, `src/app/layout.tsx`, `src/components/DtoShell.tsx` — Tema True Dark/Light, sidebar `--sb-*`, & tipografi
- `src/app/dto/kanban/page.tsx`, `src/app/dto/page.tsx`, `src/lib/date-filter.ts` — Kanban pastel + filter bulan & halaman Hari Ini
- `src/app/dto/tickets/[id]/page.tsx`, `src/app/page.tsx`, `src/lib/form-templates.ts` — Hero Card detail tiket, form publik, & label Indonesia
- `src/lib/use-dialog-a11y.ts`, `src/components/ModernSelect.tsx`, `src/lib/use-dto-workspace.ts` — A11y dialog/listbox & cache workspace
- `src/lib/ui-colors.ts` — Helper tone warna kategori form & avatar PIC (opsional/tersedia)
