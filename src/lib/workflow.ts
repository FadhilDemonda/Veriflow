import type {
  DtoUser,
  NotificationItem,
  PublicDtoUser,
  TaskCategory,
  Ticket,
  TicketLog,
  TicketStatus,
  UatItem,
  WorkType,
} from "@/types/domain";

export const STATUS_LABELS: Record<TicketStatus, string> = {
  SUBMITTED: "Verifikasi",
  IN_PROGRESS: "Dikerjakan",
  REVISION: "Revisi",
  UAT_REVIEW: "Menunggu UAT",
  DONE: "Selesai",
  ON_HOLD: "Ditunda",
  REJECTED: "Ditolak",
};

export function getTaskCategory(ticket: Pick<Ticket, "form_payload">): TaskCategory | "" {
  const raw = ticket.form_payload?.task_category;
  if (raw === "SPRINT" || raw === "PROJEK") return raw;
  return "";
}

export const DEFAULT_UAT_TEMPLATES: Record<WorkType, string[]> = {
  VISUALISASI: [
    "Angka dan metrik utama sesuai dengan data sumber unit",
    "Filter periode, ruangan, atau kategori berfungsi akurat",
    "Tampilan grafik/tabel terbaca jelas dan siap digunakan",
  ],
  APLIKASI: [
    "Alur input dan simpan data berjalan tanpa error",
    "Validasi form dan hak akses sesuai kebutuhan unit",
    "Output/ekspor data sesuai format yang diminta",
  ],
};

export interface TransitionContext {
  actorRole: "DTO" | "PUBLIC_UAT";
  actorNik?: string;
  uatToken?: string;
  uatCriteriaCount?: number;
  currentCycleItems?: UatItem[];
  revisionNote?: string;
  reasonNote?: string;
}

export type TransitionResult =
  | {
      ok: true;
      nextExecutorNik?: string;
      clearExecutor?: boolean;
      incrementCycle?: boolean;
      incrementRevision?: boolean;
    }
  | { ok: false; statusCode: number; error: string };

/**
 * Validates ticket status transitions according to Ruang DTO business rules:
 * - Assigning PIC keeps status as SUBMITTED (Request).
 * - IN_PROGRESS -> SUBMITTED is allowed for DTO (clears PIC back to Request).
 * - UNIT_REQUEST cannot bypass UAT_REVIEW to reach DONE.
 * - INTERNAL_TASK can move directly from IN_PROGRESS to DONE.
 * - UAT_REVIEW -> DONE requires valid uat_token and all current-cycle UAT items PASS.
 * - UAT_REVIEW -> REVISION requires valid uat_token and non-empty revisionNote.
 */
export function validateTransition(
  ticket: Ticket,
  targetStatus: TicketStatus,
  ctx: TransitionContext
): TransitionResult {
  const from = ticket.status;

  if (from === targetStatus) {
    return { ok: false, statusCode: 400, error: "Status tiket sudah berada di tahap ini." };
  }

  if (ctx.actorRole === "DTO") {
    if (from === "SUBMITTED" && targetStatus === "IN_PROGRESS") {
      return {
        ok: true,
        nextExecutorNik: ticket.executor_nik || ctx.actorNik || "",
      };
    }

    if (from === "IN_PROGRESS" && targetStatus === "SUBMITTED") {
      return {
        ok: true,
        clearExecutor: true,
      };
    }

    if ((from === "SUBMITTED" || from === "IN_PROGRESS") && targetStatus === "ON_HOLD") {
      if (!ctx.reasonNote || ctx.reasonNote.trim().length < 5) {
        return {
          ok: false,
          statusCode: 400,
          error: "Alasan penundaan wajib diisi (min. 5 karakter).",
        };
      }
      return { ok: true };
    }

    if ((from === "SUBMITTED" || from === "ON_HOLD") && targetStatus === "REJECTED") {
      if (!ctx.reasonNote || ctx.reasonNote.trim().length < 5) {
        return {
          ok: false,
          statusCode: 400,
          error: "Alasan penolakan wajib diisi (min. 5 karakter).",
        };
      }
      return { ok: true };
    }

    if (from === "ON_HOLD" && targetStatus === "IN_PROGRESS") {
      return {
        ok: true,
        nextExecutorNik: ticket.executor_nik || ctx.actorNik || "",
      };
    }

    if ((from === "ON_HOLD" || from === "REJECTED") && targetStatus === "SUBMITTED") {
      return {
        ok: true,
        clearExecutor: true,
      };
    }

    if ((from === "IN_PROGRESS" || from === "REVISION") && targetStatus === "UAT_REVIEW") {
      if (!ctx.uatCriteriaCount || ctx.uatCriteriaCount < 1) {
        return {
          ok: false,
          statusCode: 400,
          error: "Minimal 1 poin checklist UAT wajib diisi sebelum mengirim ke UAT.",
        };
      }
      return { ok: true, incrementCycle: true };
    }

    if (from === "IN_PROGRESS" && targetStatus === "DONE") {
      if (ticket.source_type !== "INTERNAL_TASK") {
        return {
          ok: false,
          statusCode: 400,
          error: "Request Unit tidak bisa langsung Selesai; harus melalui Review UAT oleh pemohon.",
        };
      }
      return { ok: true };
    }

    if (from === "REVISION" && targetStatus === "DONE") {
      return { ok: true };
    }

    if (from === "UAT_REVIEW" && targetStatus === "DONE") {
      return { ok: true };
    }

    if (from === "DONE" && targetStatus === "REVISION") {
      if (!ctx.revisionNote || !ctx.revisionNote.trim()) {
        return {
          ok: false,
          statusCode: 400,
          error: "Catatan revisi wajib diisi saat membuka kembali revisi.",
        };
      }
      return { ok: true, incrementRevision: true };
    }

    return {
      ok: false,
      statusCode: 400,
      error: `Transisi dari ${STATUS_LABELS[from]} ke ${STATUS_LABELS[targetStatus]} tidak diizinkan untuk Tim DTO.`,
    };
  }

  // PUBLIC_UAT transitions
  if (!ctx.uatToken || ctx.uatToken !== ticket.uat_token) {
    return { ok: false, statusCode: 403, error: "Token UAT tidak valid atau tidak cocok." };
  }

  if (from !== "UAT_REVIEW" && !(from === "DONE" && targetStatus === "REVISION")) {
    return {
      ok: false,
      statusCode: 400,
      error: "Tiket belum berada pada tahap Menunggu UAT.",
    };
  }

  if (targetStatus === "DONE") {
    const items = ctx.currentCycleItems ?? [];
    if (items.length === 0) {
      return {
        ok: false,
        statusCode: 400,
        error: "Checklist UAT kosong; tidak dapat menyetujui tiket.",
      };
    }
    const notPassed = items.filter((item) => item.status !== "PASS");
    if (notPassed.length > 0) {
      return {
        ok: false,
        statusCode: 400,
        error: `Masih ada ${notPassed.length} poin UAT yang belum berstatus Sesuai (PASS).`,
      };
    }
    return { ok: true };
  }

  if (targetStatus === "REVISION") {
    if (!ctx.revisionNote || !ctx.revisionNote.trim()) {
      return {
        ok: false,
        statusCode: 400,
        error: "Catatan revisi wajib diisi saat meminta revisi.",
      };
    }
    return { ok: true, incrementRevision: true };
  }

  return {
    ok: false,
    statusCode: 400,
    error: "Aksi UAT tidak valid.",
  };
}

export function normalizeWaNumber(raw: string): string {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

export function buildUatLink(ticket: Pick<Ticket, "ticket_id" | "uat_token">, baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return `${cleanBase}/u/${encodeURIComponent(ticket.ticket_id)}?token=${encodeURIComponent(ticket.uat_token)}`;
}

export function buildWaUatUrl(
  ticket: Pick<Ticket, "ticket_id" | "title" | "requester_name" | "requester_wa" | "uat_token">,
  baseUrl: string
): string {
  const num = normalizeWaNumber(ticket.requester_wa);
  if (!num) return "";
  const link = buildUatLink(ticket, baseUrl);
  const msg = `Assalamu'alaikum Pak/Bu ${ticket.requester_name}, request "${ticket.title}" sudah selesai, boleh dicek ulang sudah sesuai atau belum melalui link: ${link}\n\nTerima kasih 🙏`;
  return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
}

export function safeExternalUrl(url: string): string {
  const trimmed = String(url || "").trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : "";
}

export function parseMultiUrls(raw: string): string[] {
  return String(raw || "")
    .split(/[\r\n]+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function joinMultiUrls(urls: string[]): string {
  return urls
    .map((u) => String(u || "").trim())
    .filter(Boolean)
    .join("\n");
}

export function safeExternalUrls(raw: string): string[] {
  return parseMultiUrls(raw)
    .map((u) => safeExternalUrl(u))
    .filter(Boolean);
}

export const RECAP_HEADERS = [
  "Bulan",
  "Skala",
  "Unit",
  "Jenis",
  "Judul",
  "Deskripsi",
  "Pilar",
  "Platform",
  "Analitik",
  "Link Query",
  "Link Output",
  "PIC",
  "Tanggal",
] as const;

export type RecapRowInput = Pick<
  Ticket,
  | "period_month"
  | "work_scope"
  | "unit"
  | "work_type"
  | "title"
  | "description"
  | "pillar"
  | "platform"
  | "analytics_type"
  | "query_doc_url"
  | "deliverable_url"
  | "executor_nik"
  | "date_str"
>;

export function ticketToRecapRow(
  ticket: RecapRowInput,
  usersByNik: Map<string, Pick<DtoUser | PublicDtoUser, "nik" | "name">>
): string[] {
  const picName = ticket.executor_nik
    ? usersByNik.get(ticket.executor_nik)?.name ?? ticket.executor_nik
    : "";
  return [
    ticket.period_month,
    ticket.work_scope,
    ticket.unit,
    ticket.work_type,
    ticket.title,
    ticket.description,
    ticket.pillar,
    ticket.platform,
    ticket.analytics_type,
    ticket.query_doc_url,
    ticket.deliverable_url,
    picName,
    ticket.date_str,
  ];
}

function sanitizeCell(val: string): string {
  return String(val ?? "").replace(/[\t\r\n]+/g, " ").trim();
}

export function formatRecapTsv(
  tickets: RecapRowInput[],
  users: Array<Pick<DtoUser | PublicDtoUser, "nik" | "name">>
): string {
  const map = new Map(users.map((u) => [u.nik, u]));
  return tickets
    .map((t) => ticketToRecapRow(t, map).map(sanitizeCell).join("\t"))
    .join("\n");
}

function csvEscape(val: string): string {
  const str = String(val ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatRecapCsv(
  tickets: RecapRowInput[],
  users: Array<Pick<DtoUser | PublicDtoUser, "nik" | "name">>
): string {
  const map = new Map(users.map((u) => [u.nik, u]));
  const headerLine = RECAP_HEADERS.map(csvEscape).join(",");
  const rows = tickets.map((t) => ticketToRecapRow(t, map).map(csvEscape).join(","));
  return [headerLine, ...rows].join("\r\n");
}

export function buildStartWorkLogNote(picName: string, taskCategory?: string): string {
  const cleanPic = picName.trim() || "-";
  const cat = taskCategory?.trim();
  return `Mulai dikerjakan oleh ${cleanPic}${cat ? ` (${cat})` : ""}.`;
}

export function buildAutoStartWorkLogNote(picName: string): string {
  const cleanPic = picName.trim() || "-";
  return `PIC diisi (${cleanPic}) dan status otomatis menjadi Dikerjakan.`;
}

export function buildUpdatePicLogNote(picName?: string): string {
  const cleanPic = picName?.trim();
  return cleanPic ? `Memperbarui PIC tiket menjadi ${cleanPic}.` : "Mengosongkan PIC tiket.";
}

function isLogStrictlyAfter(candidateIso: string, baseIso: string): boolean {
  const ta = Date.parse(candidateIso);
  const tb = Date.parse(baseIso);
  if (Number.isFinite(ta) && Number.isFinite(tb)) {
    return ta > tb;
  }
  return candidateIso > baseIso;
}

export interface ResolveStartWorkLogParams {
  log: Pick<TicketLog, "ticket_id" | "actor_name" | "action" | "to_status" | "note" | "created_at">;
  ticket: Pick<Ticket, "ticket_id" | "executor_nik"> | undefined;
  ticketLogs: Array<Pick<TicketLog, "action" | "to_status" | "created_at">>;
  ticketNotifications: Array<
    Pick<NotificationItem, "type" | "ticket_id" | "actor_name" | "message" | "created_at">
  >;
  usersByNik: Map<string, Pick<DtoUser | PublicDtoUser, "nik" | "name">>;
}

/**
 * Resolves a corrected log note for historical START_WORK / auto-start logs
 * where the acting user or raw NIK was recorded instead of the assigned PIC name.
 * Returns null when the note is already accurate or cannot be determined safely.
 */
export function resolveFixedStartWorkLogNote({
  log,
  ticket,
  ticketLogs,
  ticketNotifications,
  usersByNik,
}: ResolveStartWorkLogParams): string | null {
  if (log.action !== "START_WORK" && log.to_status !== "IN_PROGRESS") {
    return null;
  }

  const autoMatch = log.note.match(
    /^PIC diisi \(([^)]+)\) dan status otomatis menjadi Dikerjakan\.$/
  );
  if (autoMatch) {
    const rawIdentifier = autoMatch[1].trim();
    const resolvedName = usersByNik.get(rawIdentifier)?.name?.trim();
    if (resolvedName && resolvedName !== rawIdentifier) {
      return buildAutoStartWorkLogNote(resolvedName);
    }
    return null;
  }

  const startMatch = log.note.match(
    /^Mulai dikerjakan oleh (.+?)(?: \((SPRINT|PROJEK)\))?\.$/
  );
  if (!startMatch) {
    return null;
  }

  const loggedName = startMatch[1].trim();
  const category = startMatch[2];
  const actorLower = log.actor_name.trim().toLowerCase();
  const logMs = Date.parse(log.created_at);

  // Priority 1: exact PIC_ASSIGNED notification created by the same actor within 120s
  const matchingNotif = ticketNotifications.find((n) => {
    if (n.type !== "PIC_ASSIGNED" || n.ticket_id !== log.ticket_id) return false;
    if (n.actor_name.trim().toLowerCase() !== actorLower) return false;
    const notifMs = Date.parse(n.created_at);
    if (!Number.isFinite(logMs) || !Number.isFinite(notifMs)) return false;
    if (Math.abs(notifMs - logMs) > 120_000) return false;
    return /menunjuk (.+?) sebagai PIC untuk #/.test(n.message);
  });

  if (matchingNotif) {
    const msgMatch = matchingNotif.message.match(/menunjuk (.+?) sebagai PIC untuk #/);
    const notifPicName = msgMatch?.[1]?.trim();
    if (notifPicName && notifPicName.toLowerCase() !== loggedName.toLowerCase()) {
      return buildStartWorkLogNote(notifPicName, category);
    }
    return null;
  }

  // Priority 2: safe fallback when notification is absent/deleted
  if (loggedName.toLowerCase() !== actorLower) {
    return null;
  }

  const executorNik = ticket?.executor_nik?.trim();
  const currentPicName = executorNik ? usersByNik.get(executorNik)?.name?.trim() : "";
  if (!currentPicName || currentPicName.toLowerCase() === loggedName.toLowerCase()) {
    return null;
  }

  const hasSubsequentPicOrWorkChange = ticketLogs.some(
    (other) =>
      isLogStrictlyAfter(other.created_at, log.created_at) &&
      (other.action === "UPDATE_PIC" ||
        other.action === "RETURN_TO_REQUEST" ||
        other.action === "START_WORK" ||
        other.to_status === "IN_PROGRESS")
  );
  if (hasSubsequentPicOrWorkChange) {
    return null;
  }

  return buildStartWorkLogNote(currentPicName, category);
}
