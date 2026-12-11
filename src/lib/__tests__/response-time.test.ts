import { describe, expect, it } from "vitest";
import { computeTicketResponseTimes, formatDurationId } from "../response-time";
import type { TicketLog } from "@/types/domain";

function makeLog(
  partial: Partial<TicketLog> & Pick<TicketLog, "action" | "to_status" | "created_at">
): TicketLog {
  return {
    log_id: partial.log_id ?? `L-${Math.random().toString(36).slice(2, 7)}`,
    ticket_id: partial.ticket_id ?? "1001",
    actor_name: partial.actor_name ?? "TIM DTO",
    action: partial.action,
    from_status: partial.from_status ?? "",
    to_status: partial.to_status,
    note: partial.note ?? "",
    created_at: partial.created_at,
  };
}

describe("formatDurationId", () => {
  it("formats sub-minute, minutes, hours, and days cleanly", () => {
    expect(formatDurationId(0)).toBe("< 1 mnt");
    expect(formatDurationId(45_000)).toBe("< 1 mnt");
    expect(formatDurationId(15 * 60_000)).toBe("15 mnt");
    expect(formatDurationId(2 * 3_600_000)).toBe("2 jam");
    expect(formatDurationId(2 * 3_600_000 + 30 * 60_000)).toBe("2 jam 30 mnt");
    expect(formatDurationId(24 * 3_600_000)).toBe("1 hari");
    expect(formatDurationId(27 * 3_600_000)).toBe("1 hari 3 jam");
  });

  it("handles negative or NaN values safely", () => {
    expect(formatDurationId(-100)).toBe("—");
    expect(formatDurationId(Number.NaN)).toBe("—");
  });
});

describe("computeTicketResponseTimes", () => {
  it("computes all 3 metrics accurately even when logs are unsorted", () => {
    const logs: TicketLog[] = [
      makeLog({
        action: "UAT_APPROVE",
        to_status: "DONE",
        note: "UAT ke-1 disetujui.",
        created_at: "2026-12-11T10:30:00.000Z",
      }),
      makeLog({
        action: "START_WORK",
        to_status: "IN_PROGRESS",
        created_at: "2026-12-11T02:30:00.000Z",
      }),
      makeLog({
        action: "SUBMIT_UAT",
        to_status: "UAT_REVIEW",
        note: "Mengirim UAT ke-1 (3 poin checklist).",
        created_at: "2026-12-11T08:30:00.000Z",
      }),
      makeLog({
        action: "SUBMIT_REQUEST",
        to_status: "SUBMITTED",
        created_at: "2026-12-11T01:00:00.000Z",
      }),
    ];

    const metrics = computeTicketResponseTimes(
      {
        created_at: "2026-12-11T01:00:00.000Z",
        status: "DONE",
        source_type: "UNIT_REQUEST",
        current_uat_cycle: 1,
      },
      logs
    );

    expect(metrics.map((m) => [m.key, m.status, m.durationText])).toEqual([
      ["req_to_work", "DONE", "1 jam 30 mnt"],
      ["work_to_uat", "DONE", "6 jam"],
      ["uat_to_approve", "DONE", "2 jam"],
    ]);
  });

  it("annotates UAT cycle > 1 when approved after revision", () => {
    const logs: TicketLog[] = [
      makeLog({
        action: "SUBMIT_REQUEST",
        to_status: "SUBMITTED",
        created_at: "2026-12-10T01:00:00.000Z",
      }),
      makeLog({
        action: "START_WORK",
        to_status: "IN_PROGRESS",
        created_at: "2026-12-10T02:00:00.000Z",
      }),
      makeLog({
        action: "SUBMIT_UAT",
        to_status: "UAT_REVIEW",
        note: "Mengirim UAT ke-1 (2 poin checklist).",
        created_at: "2026-12-10T04:00:00.000Z",
      }),
      makeLog({
        action: "UAT_REVISION",
        to_status: "REVISION",
        note: "Perlu ubah warna",
        created_at: "2026-12-10T05:00:00.000Z",
      }),
      makeLog({
        action: "SUBMIT_UAT",
        to_status: "UAT_REVIEW",
        note: "Mengirim UAT ke-2 (2 poin checklist).",
        created_at: "2026-12-10T07:00:00.000Z",
      }),
      makeLog({
        action: "UAT_APPROVE",
        to_status: "DONE",
        note: "UAT ke-2 disetujui.",
        created_at: "2026-12-11T04:00:00.000Z",
      }),
    ];

    const metrics = computeTicketResponseTimes(
      {
        created_at: "2026-12-10T01:00:00.000Z",
        status: "DONE",
        source_type: "UNIT_REQUEST",
        current_uat_cycle: 2,
      },
      logs
    );

    expect(metrics[2].durationText).toBe("1 hari");
    expect(metrics[2].note).toBe("s.d. UAT #2 disetujui");
  });

  it("handles internal task created directly in IN_PROGRESS and completed without UAT", () => {
    const logs: TicketLog[] = [
      makeLog({
        action: "CREATE_INTERNAL_TASK",
        to_status: "IN_PROGRESS",
        created_at: "2026-12-11T03:00:00.000Z",
      }),
      makeLog({
        action: "MARK_DONE",
        to_status: "DONE",
        created_at: "2026-12-11T03:45:00.000Z",
      }),
    ];

    const metrics = computeTicketResponseTimes(
      {
        created_at: "2026-12-11T03:00:00.000Z",
        status: "DONE",
        source_type: "INTERNAL_TASK",
        current_uat_cycle: 0,
      },
      logs
    );

    expect(metrics.map((m) => [m.key, m.status, m.durationText, m.note])).toEqual([
      ["req_to_work", "DONE", "< 1 mnt", undefined],
      ["work_to_uat", "NA", "—", "Tanpa UAT"],
      ["uat_to_approve", "NA", "—", "Tanpa UAT"],
    ]);
  });

  it("returns PENDING labels for newly submitted ticket and handles invalid timestamps safely", () => {
    const metrics = computeTicketResponseTimes(
      {
        created_at: "not-a-date",
        status: "SUBMITTED",
        source_type: "UNIT_REQUEST",
        current_uat_cycle: 0,
      },
      []
    );

    expect(metrics.map((m) => [m.key, m.status, m.durationText])).toEqual([
      ["req_to_work", "PENDING", "Belum mulai"],
      ["work_to_uat", "PENDING", "Belum mulai"],
      ["uat_to_approve", "PENDING", "Belum UAT"],
    ]);
  });

  it("shows Ditunda for ON_HOLD and NA (Ditolak) for REJECTED", () => {
    const onHoldMetrics = computeTicketResponseTimes(
      {
        created_at: "2026-12-10T01:00:00.000Z",
        status: "ON_HOLD",
        source_type: "UNIT_REQUEST",
        current_uat_cycle: 0,
      },
      []
    );
    expect(onHoldMetrics.map((m) => m.durationText)).toEqual(["Ditunda", "Ditunda", "Ditunda"]);

    const rejectedMetrics = computeTicketResponseTimes(
      {
        created_at: "2026-12-10T01:00:00.000Z",
        status: "REJECTED",
        source_type: "UNIT_REQUEST",
        current_uat_cycle: 0,
      },
      []
    );
    expect(rejectedMetrics.map((m) => [m.status, m.durationText, m.note])).toEqual([
      ["NA", "—", "Ditolak"],
      ["NA", "—", "Ditolak"],
      ["NA", "—", "Ditolak"],
    ]);
  });
});
