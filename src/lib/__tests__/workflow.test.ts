import { describe, expect, it } from "vitest";
import {
  buildWaUatUrl,
  formatRecapCsv,
  formatRecapTsv,
  getTaskCategory,
  joinMultiUrls,
  normalizeWaNumber,
  parseMultiUrls,
  safeExternalUrls,
  validateTransition,
} from "../workflow";
import type { Ticket, UatItem } from "@/types/domain";

const baseTicket: Ticket = {
  ticket_id: "REQ-042",
  source_type: "UNIT_REQUEST",
  period_month: "Desember 2026",
  work_scope: "TIM",
  unit: "RAWAT INAP",
  work_type: "VISUALISASI",
  title: "DASHBOARD MONITORING EKLAIM RANAP",
  description: "Perbandingan tarif RS vs INA-CBG",
  pillar: "DIGITAL",
  platform: "SUPERSET",
  analytics_type: "DESCRIPTIVE",
  query_doc_url: "https://herbariumm.netlify.app/?detail=qry_mx760vol_t1psa",
  deliverable_url: "http://192.168.0.88:8088/superset/dashboard/416/",
  requester_name: "Kepala Unit Ranap",
  requester_wa: "081234567890",
  executor_nik: "10884",
  date_str: "03/12/2026",
  status: "UAT_REVIEW",
  uat_token: "secret_tok_123",
  revision_count: 0,
  current_uat_cycle: 1,
  updated_at: "2026-12-08T10:00:00.000Z",
  version: 1,
};

const passItems: UatItem[] = [
  {
    item_id: "UAT-1",
    ticket_id: "REQ-042",
    uat_cycle: 1,
    order_no: 1,
    criterion: "Angka sesuai",
    status: "PASS",
    reviewer_note: "",
    checked_at: "2026-12-08T11:00:00.000Z",
  },
];

describe("validateTransition", () => {
  it("rejects public UAT when token is invalid or missing", () => {
    const res = validateTransition(baseTicket, "DONE", {
      actorRole: "PUBLIC_UAT",
      uatToken: "wrong_token",
      currentCycleItems: passItems,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.statusCode).toBe(403);
  });

  it("blocks UAT_REVIEW -> DONE when any item is PENDING or FAIL", () => {
    const items: UatItem[] = [
      ...passItems,
      { ...passItems[0], item_id: "UAT-2", order_no: 2, status: "PENDING" },
    ];
    const res = validateTransition(baseTicket, "DONE", {
      actorRole: "PUBLIC_UAT",
      uatToken: "secret_tok_123",
      currentCycleItems: items,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.statusCode).toBe(400);
  });

  it("allows UAT_REVIEW -> DONE when token is valid and all items PASS", () => {
    const res = validateTransition(baseTicket, "DONE", {
      actorRole: "PUBLIC_UAT",
      uatToken: "secret_tok_123",
      currentCycleItems: passItems,
    });
    expect(res).toEqual({ ok: true });
  });

  it("requires revisionNote when requesting REVISION", () => {
    const res = validateTransition(baseTicket, "REVISION", {
      actorRole: "PUBLIC_UAT",
      uatToken: "secret_tok_123",
      revisionNote: "   ",
    });
    expect(res.ok).toBe(false);

    const okRes = validateTransition(baseTicket, "REVISION", {
      actorRole: "PUBLIC_UAT",
      uatToken: "secret_tok_123",
      revisionNote: "Filter ruangan belum muncul",
    });
    expect(okRes).toEqual({ ok: true, incrementRevision: true });
  });

  it("prevents UNIT_REQUEST from bypassing UAT to DONE, but allows INTERNAL_TASK", () => {
    const unitInProg: Ticket = { ...baseTicket, status: "IN_PROGRESS", source_type: "UNIT_REQUEST" };
    const unitRes = validateTransition(unitInProg, "DONE", { actorRole: "DTO", actorNik: "10884" });
    expect(unitRes.ok).toBe(false);

    const internalInProg: Ticket = { ...unitInProg, source_type: "INTERNAL_TASK" };
    const internalRes = validateTransition(internalInProg, "DONE", {
      actorRole: "DTO",
      actorNik: "10884",
    });
    expect(internalRes).toEqual({ ok: true });
  });

  it("allows DTO to return IN_PROGRESS ticket back to SUBMITTED and clear PIC", () => {
    const inProg: Ticket = { ...baseTicket, status: "IN_PROGRESS" };
    const res = validateTransition(inProg, "SUBMITTED", {
      actorRole: "DTO",
      actorNik: "10884",
    });
    expect(res).toEqual({ ok: true, clearExecutor: true });
  });

  it("enforces reasonNote for ON_HOLD and REJECTED and allows reopen/resume", () => {
    const submitted: Ticket = { ...baseTicket, status: "SUBMITTED" };
    expect(
      validateTransition(submitted, "ON_HOLD", { actorRole: "DTO", actorNik: "10884", reasonNote: "abc" }).ok
    ).toBe(false);
    expect(
      validateTransition(submitted, "ON_HOLD", {
        actorRole: "DTO",
        actorNik: "10884",
        reasonNote: "Menunggu data unit",
      })
    ).toEqual({ ok: true });

    expect(
      validateTransition(submitted, "REJECTED", { actorRole: "DTO", actorNik: "10884", reasonNote: "" }).ok
    ).toBe(false);
    expect(
      validateTransition(submitted, "REJECTED", {
        actorRole: "DTO",
        actorNik: "10884",
        reasonNote: "Duplikat request sebelumnya",
      })
    ).toEqual({ ok: true });

    const onHold: Ticket = { ...baseTicket, status: "ON_HOLD", executor_nik: "10912" };
    expect(
      validateTransition(onHold, "IN_PROGRESS", { actorRole: "DTO", actorNik: "10884" })
    ).toEqual({ ok: true, nextExecutorNik: "10912" });

    const rejected: Ticket = { ...baseTicket, status: "REJECTED" };
    expect(
      validateTransition(rejected, "SUBMITTED", { actorRole: "DTO", actorNik: "10884" })
    ).toEqual({ ok: true, clearExecutor: true });
  });

  it("reads task_category safely from form_payload", () => {
    expect(getTaskCategory({ form_payload: { task_category: "SPRINT" } })).toBe("SPRINT");
    expect(getTaskCategory({ form_payload: { task_category: "PROJEK" } })).toBe("PROJEK");
    expect(getTaskCategory({ form_payload: { task_category: "OTHER" } })).toBe("");
    expect(getTaskCategory({ form_payload: undefined })).toBe("");
  });
});

describe("WhatsApp & Recap formatting", () => {
  it("normalizes Indonesian WhatsApp numbers", () => {
    expect(normalizeWaNumber("0812-3456-7890")).toBe("6281234567890");
    expect(normalizeWaNumber("6281234567890")).toBe("6281234567890");
    expect(normalizeWaNumber("81234567890")).toBe("6281234567890");
  });

  it("builds wa.me UAT URL with magic link", () => {
    const url = buildWaUatUrl(baseTicket, "https://dto.rs.internal");
    expect(url).toContain("https://wa.me/6281234567890?text=");
    expect(url).toContain(encodeURIComponent("https://dto.rs.internal/u/REQ-042?token=secret_tok_123"));
  });

  it("formats 13-column TSV and CSV recap accurately", () => {
    const users = [{ nik: "10884", name: "FADHIL" }];
    const tsv = formatRecapTsv([baseTicket], users);
    expect(tsv.split("\t")).toHaveLength(13);
    expect(tsv).toContain("Desember 2026\tTIM\tRAWAT INAP\tVISUALISASI\tDASHBOARD MONITORING EKLAIM RANAP");
    expect(tsv).toContain("\tFADHIL\t03/12/2026");

    const csv = formatRecapCsv([baseTicket], users);
    const lines = csv.split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("Bulan,Skala,Unit,Jenis,Judul");
  });

  it("parses, joins, and sanitizes multi-line URLs", () => {
    const raw = "  https://a.example.com \n\n http://b.example.com/1 \r\n javascript:alert(1) ";
    expect(parseMultiUrls(raw)).toEqual([
      "https://a.example.com",
      "http://b.example.com/1",
      "javascript:alert(1)",
    ]);
    expect(safeExternalUrls(raw)).toEqual([
      "https://a.example.com",
      "http://b.example.com/1",
    ]);
    expect(joinMultiUrls([" https://a.example.com ", "", "http://b.example.com/1"])).toBe(
      "https://a.example.com\nhttp://b.example.com/1"
    );
  });
});
