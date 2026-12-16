import type { Ticket, TicketLog } from "@/types/domain";
import { isHolidayOrWeekend } from "./holidays";

export type ResponseMetricStatus = "DONE" | "PENDING" | "NA";

export interface ResponseMetric {
  key: "req_to_work" | "work_to_uat" | "uat_to_approve" | "work_to_done";
  label: string;
  durationMs: number | null;
  durationText: string;
  status: ResponseMetricStatus;
  startAt: string | null;
  endAt: string | null;
  note?: string;
}

function validIso(s?: string | null): string | null {
  if (!s) return null;
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? s : null;
}

const WIB_OFFSET_MS = 7 * 3_600_000;
const DAY_MS = 24 * 3_600_000;

function formatWibDateKey(wibMidnightUtcMs: number): { key: string; dayOfWeek: number } {
  const d = new Date(wibMidnightUtcMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return {
    key: `${y}-${m}-${day}`,
    dayOfWeek: d.getUTCDay(),
  };
}

export function diffBusinessMs(
  start: string | null,
  end: string | null,
  extraHolidays?: ReadonlySet<string>
): number | null {
  if (!start || !end) return null;
  const s = Date.parse(start);
  const e = Date.parse(end);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return null;
  if (e === s) return 0;

  const startWib = s + WIB_OFFSET_MS;
  const endWib = e + WIB_OFFSET_MS;
  const firstDayWib = Math.floor(startWib / DAY_MS) * DAY_MS;
  const lastDayWib = Math.floor(endWib / DAY_MS) * DAY_MS;

  let total = 0;
  for (let dayWib = firstDayWib; dayWib <= lastDayWib; dayWib += DAY_MS) {
    const { key, dayOfWeek } = formatWibDateKey(dayWib);
    if (isHolidayOrWeekend(key, dayOfWeek, extraHolidays)) continue;
    const segStart = Math.max(startWib, dayWib);
    const segEnd = Math.min(endWib, dayWib + DAY_MS);
    if (segEnd > segStart) {
      total += segEnd - segStart;
    }
  }
  return total;
}

function diffMs(start: string | null, end: string | null): number | null {
  return diffBusinessMs(start, end);
}

export function formatDurationId(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "—";
  if (ms < 60_000) return "< 1 mnt";

  const totalMins = Math.floor(ms / 60_000);
  if (totalMins < 60) return `${totalMins} mnt`;

  const totalHours = Math.floor(totalMins / 60);
  const remMins = totalMins % 60;
  if (totalHours < 24) {
    return remMins > 0 ? `${totalHours} jam ${remMins} mnt` : `${totalHours} jam`;
  }

  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `${days} hari ${remHours} jam` : `${days} hari`;
}

export function formatShortTimestampId(iso: string | null): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(ms));
}

export function computeTicketResponseTimes(
  ticket: Pick<Ticket, "created_at" | "status" | "source_type" | "current_uat_cycle">,
  logs: TicketLog[]
): ResponseMetric[] {
  const sortedLogs = [...logs].sort((a, b) => {
    const ta = Date.parse(a.created_at);
    const tb = Date.parse(b.created_at);
    if (!Number.isFinite(ta) && !Number.isFinite(tb)) return 0;
    if (!Number.isFinite(ta)) return 1;
    if (!Number.isFinite(tb)) return -1;
    return ta - tb;
  });

  const reqLog = sortedLogs.find(
    (l) => l.action === "SUBMIT_REQUEST" || l.action === "CREATE_INTERNAL_TASK"
  );
  const tReq = validIso(reqLog?.created_at) ?? validIso(ticket.created_at);

  const workLog = sortedLogs.find(
    (l) => l.action === "START_WORK" || l.to_status === "IN_PROGRESS"
  );
  const tWork = validIso(workLog?.created_at);

  const uat1Log =
    sortedLogs.find(
      (l) =>
        (l.action === "SUBMIT_UAT" || l.to_status === "UAT_REVIEW") &&
        (l.note || "").includes("UAT ke-1")
    ) ??
    sortedLogs.find((l) => l.action === "SUBMIT_UAT" || l.to_status === "UAT_REVIEW");
  const tUat1 = validIso(uat1Log?.created_at);

  const uat1Ms = tUat1 ? Date.parse(tUat1) : null;
  const approveLog = sortedLogs.find((l) => {
    if ((l.action !== "UAT_APPROVE" && l.action !== "APPROVE_UAT") || l.to_status !== "DONE") {
      return false;
    }
    if (uat1Ms === null) return true;
    const ms = Date.parse(l.created_at);
    return Number.isFinite(ms) && ms >= uat1Ms;
  });
  const tApprove = validIso(approveLog?.created_at);

  const doneWithoutUat = ticket.status === "DONE" && !tUat1;
  const isRejected = ticket.status === "REJECTED";
  const isOnHold = ticket.status === "ON_HOLD";

  // 1. Req -> Dikerjakan
  const reqWorkMs = diffMs(tReq, tWork);
  const reqToWork: ResponseMetric =
    reqWorkMs !== null
      ? {
          key: "req_to_work",
          label: "Req → Dikerjakan",
          durationMs: reqWorkMs,
          durationText: formatDurationId(reqWorkMs),
          status: "DONE",
          startAt: tReq,
          endAt: tWork,
        }
      : isRejected
      ? {
          key: "req_to_work",
          label: "Req → Dikerjakan",
          durationMs: null,
          durationText: "—",
          status: "NA",
          startAt: tReq,
          endAt: null,
          note: "Ditolak",
        }
      : ticket.status === "DONE" && !tWork
      ? {
          key: "req_to_work",
          label: "Req → Dikerjakan",
          durationMs: null,
          durationText: "—",
          status: "NA",
          startAt: tReq,
          endAt: null,
          note: "Langsung selesai",
        }
      : {
          key: "req_to_work",
          label: "Req → Dikerjakan",
          durationMs: null,
          durationText: isOnHold ? "Ditunda" : "Belum mulai",
          status: "PENDING",
          startAt: tReq,
          endAt: null,
        };

  if (ticket.source_type === "INTERNAL_TASK" && !tUat1) {
    const workMs = tWork ? Date.parse(tWork) : null;
    const doneLogs =
      ticket.status === "DONE"
        ? sortedLogs.filter((l) => {
            if (l.to_status !== "DONE") return false;
            if (workMs === null) return true;
            const ms = Date.parse(l.created_at);
            return Number.isFinite(ms) && ms >= workMs;
          })
        : [];
    const doneLog = doneLogs[doneLogs.length - 1];
    const tDone = validIso(doneLog?.created_at);
    const workDoneMs = ticket.status === "DONE" ? diffMs(tWork, tDone) : null;
    const workToDone: ResponseMetric =
      workDoneMs !== null
        ? {
            key: "work_to_done",
            label: "Kerjakan → Selesai",
            durationMs: workDoneMs,
            durationText: formatDurationId(workDoneMs),
            status: "DONE",
            startAt: tWork,
            endAt: tDone,
          }
        : isRejected
        ? {
            key: "work_to_done",
            label: "Kerjakan → Selesai",
            durationMs: null,
            durationText: "—",
            status: "NA",
            startAt: tWork,
            endAt: null,
            note: "Ditolak",
          }
        : ticket.status === "DONE" && !tWork
        ? {
            key: "work_to_done",
            label: "Kerjakan → Selesai",
            durationMs: null,
            durationText: "—",
            status: "NA",
            startAt: null,
            endAt: tDone,
            note: "Langsung selesai",
          }
        : {
            key: "work_to_done",
            label: "Kerjakan → Selesai",
            durationMs: null,
            durationText: isOnHold ? "Ditunda" : tWork ? "Sedang dikerjakan" : "Belum mulai",
            status: "PENDING",
            startAt: tWork,
            endAt: null,
          };

    return [reqToWork, workToDone];
  }

  // 2. Kerja -> UAT #1
  const workUatMs = diffMs(tWork, tUat1);
  const workToUat: ResponseMetric =
    workUatMs !== null
      ? {
          key: "work_to_uat",
          label: "Kerja → UAT #1",
          durationMs: workUatMs,
          durationText: formatDurationId(workUatMs),
          status: "DONE",
          startAt: tWork,
          endAt: tUat1,
        }
      : isRejected
      ? {
          key: "work_to_uat",
          label: "Kerja → UAT #1",
          durationMs: null,
          durationText: "—",
          status: "NA",
          startAt: tWork,
          endAt: null,
          note: "Ditolak",
        }
      : doneWithoutUat
      ? {
          key: "work_to_uat",
          label: "Kerja → UAT #1",
          durationMs: null,
          durationText: "—",
          status: "NA",
          startAt: tWork,
          endAt: null,
          note: "Tanpa UAT",
        }
      : {
          key: "work_to_uat",
          label: "Kerja → UAT #1",
          durationMs: null,
          durationText: isOnHold ? "Ditunda" : tWork ? "Menunggu UAT" : "Belum mulai",
          status: "PENDING",
          startAt: tWork,
          endAt: null,
        };

  // 3. UAT -> Disetujui
  const uatApproveMs = diffMs(tUat1, tApprove);
  let approveNote: string | undefined;
  if (uatApproveMs !== null && approveLog?.note) {
    const match = approveLog.note.match(/UAT ke-(\d+)/);
    const cycle = match ? Number.parseInt(match[1], 10) : 1;
    if (Number.isFinite(cycle) && cycle > 1) {
      approveNote = `s.d. UAT #${cycle} disetujui`;
    }
  }

  const uatToApprove: ResponseMetric =
    uatApproveMs !== null
      ? {
          key: "uat_to_approve",
          label: "UAT → Disetujui",
          durationMs: uatApproveMs,
          durationText: formatDurationId(uatApproveMs),
          status: "DONE",
          startAt: tUat1,
          endAt: tApprove,
          note: approveNote,
        }
      : isRejected
      ? {
          key: "uat_to_approve",
          label: "UAT → Disetujui",
          durationMs: null,
          durationText: "—",
          status: "NA",
          startAt: tUat1,
          endAt: null,
          note: "Ditolak",
        }
      : doneWithoutUat
      ? {
          key: "uat_to_approve",
          label: "UAT → Disetujui",
          durationMs: null,
          durationText: "—",
          status: "NA",
          startAt: tUat1,
          endAt: null,
          note: "Tanpa UAT",
        }
      : {
          key: "uat_to_approve",
          label: "UAT → Disetujui",
          durationMs: null,
          durationText: isOnHold ? "Ditunda" : tUat1 ? "Menunggu ACC" : "Belum UAT",
          status: "PENDING",
          startAt: tUat1,
          endAt: null,
        };

  return [reqToWork, workToUat, uatToApprove];
}
