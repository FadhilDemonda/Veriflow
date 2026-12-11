# Project Handoff — Ruang DTO (Veriflow)
_Last updated: 2026-12-11 | Branch: `main` (HEAD `b3e1fbc` + uncommitted changes in `src/`) | Env: Next.js 15 (`DATA_SOURCE=sheets`)_

## 1. Current State
- **Live Deploy & Repo:** GitHub `FadhilDemonda/Veriflow` (`main`); Netlify `https://veriflow-dto.netlify.app` (siteId `5485e7fd-4dd0-4760-983c-091cef4ab607`).
- **Verification Status:** `npx.cmd tsc --noEmit` & `npm.cmd test` **39/39 passed** (5 test files: `notifications`, `response-time`, `workflow`, `date-and-form`, `master-data`).
- **Pushed (`b3e1fbc`):**
  - Form publik (`/`): simpan `localStorage` Identitas Pemohon (`Reset Identitas`) + reset detail saat `+ Ajukan Request Lain`.
  - `/dto/new`: disamakan dengan template Form Permintaan Unit (semua field opsional).
  - Detail tiket: Monitoring **Respon Time** (`Req → Dikerjakan`, `Kerja → UAT #1`, `UAT → Disetujui`), modal **Edit Isi Request**, & **Hapus Request**.
  - **Notifikasi In-App** global (`NotificationBell.tsx` + tab `notifications` `A:I`) & optimasi Google Sheets (`JWT` singleton, `batchGet`, TTL bertingkat).
- **Uncommitted in `src/` (siap commit/push):**
  - Form publik (`/`): default `Jenis Permintaan` kosong (`Harap isi...` merah), header font diperbesar, default `Tanggal Dibutuhkan` otomatis (`Tinggi` +0h, `Sedang` +2h, `Rendah` +5h).
  - Notifikasi In-App: polling 15s (tab aktif) + TTL `notifications` 15s + floating toast popup.
  - **Verifikasi Backlog & Kategori:** status `ON_HOLD` (Ditunda) & `REJECTED` (Ditolak) + alasan wajib, `REOPEN_REQUEST`, kategori `SPRINT`/`PROJEK` di `form_payload`, popup 3-tab `VerifyTicketModal.tsx` (`Kerjakan | Tunda | Tolak`).
  - **Navigasi & View ClickUp:** `/dto/requests` dihapus dari sidebar (redirect ke `/dto/kanban?view=list`); `/dto/kanban` punya switcher **Board (kolom 1 = Verifikasi + panel Ditunda/Ditolak) | List** + filter `Sprint/Projek` & `PIC`.

## 2. Locked Decisions & Constraints
- **Keamanan Git:** `data/`, `.env.local`, dan `.netlify/` wajib tetap di `.gitignore`.
- **Schema Google Sheets:** `tickets` (`A:AB`) tidak dipecah — `task_category` disimpan di `form_payload_json`, `ON_HOLD`/`REJECTED` di kolom `status` + alasan di `ticket_logs`, notifikasi di tab `notifications` (`A:I`).
- **Anti-Reuse `ticket_id`:** `deleteTicket` menghapus `work_tasks`, `uat_items`, & `notifications` terkait, **tidak** menghapus `ticket_logs`.
- **Alur Wajib:** `UNIT_REQUEST` wajib lewat UAT sebelum `DONE`; pertahankan token tema Light/Dark (`globals.css`) & label `Tugas Saya` saat filter PIC = `Saya Sendiri`.

## 3. Known Issues / Edge Cases
- Perubahan terbaru di `src/` belum di-commit/push ke `origin/main`; dev server lokal (`npm.cmd run dev`) masih berjalan di `http://localhost:3000`.
- Upload lampiran (`/api/public/upload`) masih menulis ke disk lokal `data/uploads/` (ephemeral di Netlify serverless).
- Notifikasi eksternal via Gmail SMTP (`nodemailer` + kolom `email` di `users`/`MASTER_USER`) ditunda untuk fase berikutnya.

## 4. Next Concrete Steps
1. Commit & push seluruh perubahan `src/` ke `origin/main` dan verifikasi deploy produksi di `https://veriflow-dto.netlify.app`.
2. (Opsional Fase 2) Tambah notifikasi Gmail SMTP bila diinginkan (`GMAIL_USER` + `GMAIL_APP_PASSWORD` di Netlify env).
3. (Opsional) Migrasi `/api/public/upload` dari `data/uploads/` ke `@netlify/blobs` atau Google Drive.

## 5. Key Files
- `src/components/VerifyTicketModal.tsx`, `src/components/EditRequestModal.tsx`, `src/components/NotificationBell.tsx` — Modal verifikasi 3-tab, edit request, dan lonceng notif + toast
- `src/app/dto/page.tsx`, `src/app/dto/kanban/page.tsx`, `src/app/dto/tickets/[id]/page.tsx`, `src/app/page.tsx`, `src/app/u/[id]/page.tsx` — Hari Ini, Board/List Kanban, Detail Tiket, Form Publik, UAT Publik
- `src/lib/workflow.ts`, `src/lib/response-time.ts`, `src/lib/notifications.ts`, `src/lib/repo/sheets-client.ts`, `src/lib/repo/sheets-repo.ts` — State machine, respon time, notif global, dan `batchGet` Sheets
