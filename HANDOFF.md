# Project Handoff — Ruang DTO (Veriflow)
_Last updated: 2026-12-10 | Branch: `main` (`4bfff82` + uncommitted local changes) | Env: Next.js 15 (`DATA_SOURCE=sheets`)_

## 1. Current State
- **Live Deploy & Repo:** GitHub `FadhilDemonda/Veriflow` (`main`); Netlify `https://veriflow-dto.netlify.app` (siteId `5485e7fd-4dd0-4760-983c-091cef4ab607`, Next.js Runtime v5 via `netlify.toml`, Google Fonts dimuat via `<link>` di `layout.tsx`).
- **Google Sheets Live (`1-KYXeu_n4hkuNTzb0KWWqPDIMzdXzjff0OwG_-HMe_o`):** Service Account aktif; seluruh tab operasional (`users`, `tickets`, `work_tasks`, `uat_items`, `ticket_logs`, `recap_entries`) + 6 tab master (`Unit` 55 unit, `MASTER_USER`, `MASTER_FORM`, `MASTER_REMINDER`, `MASTER_UAT_TEMPLATE`, `MASTER_REKAP` 46 baris) sudah tersinkron.
- **UI & UX Selesai:**
  - Teks putih pada semua header/tabel `--bg-sidebar`, sidebar biru tua juga di Dark Mode, header kartu *Kirim ke Review UAT* bergradien biru tua.
  - Sub-poin Pengerjaan diubah menjadi **Reminder Pengerjaan** (grid card bernomor 2 kolom tanpa checkbox/progress, default otomatis dari `MASTER_REMINDER`, validasi input kosong).
  - Halaman publik UAT (`/u/[id]`): judul *Form UAT*, tombol *Revisi / Tambahan*.
  - Detail tiket (`/dto/tickets/[id]`): sidebar tetap freeze saat loading + cache detail per `ticketId`.
  - Form **Tambah Tugas Internal DTO** (`/dto/new`) & **Rekapan DTO** (`/dto/recap`): dropdown sinkron ke `MASTER_REKAP` + `Unit`, label `(Herbarium)` & placeholder link default dihapus.
- **Perubahan Lokal Belum Di-commit (sudah lolos `npm.cmd test` 24/24 & `tsc --noEmit`):**
  - Default tema diubah ke **Light Mode** (`layout.tsx`, `ThemeToggle.tsx`, `globals.css`).
  - Field **Jabatan Pemohon** di `/` menjadi dropdown `ModernSelect` (`Staf`, `Koordinator`, `Supervisor`, `Manajer/ Ka.Instalasi/ Ketua Tim`, `Direktur`).
  - Form `/` punya validasi top-to-bottom + auto-scroll & sorotan merah ke field wajib kosong pertama.
  - Progress bar & counter `done/total` dihapus dari kartu Kanban (`/dto/kanban`).

## 2. Locked Decisions & Constraints
- **Keamanan Git:** `data/`, `.env.local`, dan `.netlify/` wajib tetap di `.gitignore` (berisi kredensial Service Account & DB lokal).
- **Schema Google Sheets:** Range baca `sheets-client.ts` memakai `A:AZ` (tab `tickets` punya 28 kolom `A:AB`); multi-link sebaiknya disimpan dipisahkan `"\n"` dalam kolom string yang sama (`query_doc_url`, `deliverable_url`) tanpa memecah skema.
- **Transisi Bisnis & Tema:** `UNIT_REQUEST` tetap wajib lewat UAT sebelum `DONE`; palet 5 warna brand + tipografi `Plus Jakarta Sans` & `JetBrains Mono` dipertahankan.

## 3. Known Issues / Edge Cases
- Perubahan lokal terbaru (Light Mode default, dropdown Jabatan Pemohon, auto-scroll validasi form, hapus Progress Kanban) belum di-commit/push ke GitHub.
- Pastikan link Continuous Deployment GitHub (`FadhilDemonda/Veriflow` → Netlify `veriflow-dto`) sudah tersimpan di dashboard Netlify Brave; jika belum, `git push` tidak otomatis memicu deploy Netlify.
- Browser yang pernah klik toggle Dark Mode tetap menyimpan `ruang-dto-theme="dark"` di `localStorage` hingga di-toggle manual.

## 4. Next Concrete Steps
1. **Implementasi Multi-Link (`query_doc_url` & `deliverable_url`):** tambah helper `parseMultiUrls`/`safeExternalUrls`/`joinMultiUrls` (`src/lib/workflow.ts`), buat komponen `src/components/MultiLinkInput.tsx` (+ tombol *Tambah link* & hapus), pasang di `/dto/new`, `/dto/recap`, dan `/dto/tickets/[id]`, serta tampilkan multi-link di tabel `/dto/recap` & halaman UAT `/u/[id]`.
2. **Commit & Push:** commit perubahan lokal yang tertunda + fitur multi-link ke `origin main` (verifikasi `npm.cmd test` & `tsc --noEmit` dulu).
3. **Verifikasi Deploy Produksi:** pastikan deploy terbaru di `https://veriflow-dto.netlify.app` berjalan otomatis dari GitHub (atau trigger deploy via Netlify).

## 5. Key Files
- `src/lib/master-data.ts`, `src/lib/repo/sheets-client.ts`, `src/lib/repo/sheets-repo.ts` — Sinkronisasi tab master & operasional Google Sheets
- `src/app/page.tsx`, `src/lib/form-templates.ts` — Form publik, dropdown Jabatan Pemohon, auto-scroll validasi, & konstanta master
- `src/app/dto/new/page.tsx`, `src/app/dto/recap/page.tsx`, `src/app/api/dto/master-recap/route.ts` — Tugas internal & Rekapan DTO dengan dropdown `MASTER_REKAP`
- `src/app/dto/tickets/[id]/page.tsx`, `src/app/dto/kanban/page.tsx`, `src/lib/use-dto-workspace.ts` — Detail tiket (Reminder, cache, sidebar freeze) & Kanban
- `src/app/layout.tsx`, `src/app/globals.css`, `src/components/ThemeToggle.tsx` — Default Light Mode & tipografi stylesheet
- `scripts/seed-master-rekap.ts`, `scripts/export-master-xlsx.ts` — Seed `MASTER_REKAP` ke Sheets & export workbook master
