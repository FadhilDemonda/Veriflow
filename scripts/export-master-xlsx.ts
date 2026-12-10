import fs from "fs/promises";
import path from "path";
import zlib from "zlib";
import {
  DATA_FORMAT_OPTIONS,
  DATA_PURPOSE_OPTIONS,
  DEFAULT_RECAP_MASTER,
  DEFAULT_UAT_CRITERIA_BY_FORM_TYPE,
  DEFAULT_UNIT_OPTIONS,
  DEFAULT_WORK_TASKS_BY_FORM_TYPE,
  FORM_FIELD_TYPES,
  FORM_OUTPUT_OPTIONS,
  FORM_PAYLOAD_LABELS,
  PRIORITY_OPTIONS,
  REQUESTER_ROLE_OPTIONS,
  REQUEST_FORM_TYPES,
} from "../src/lib/form-templates";
import { SHEET_HEADERS } from "../src/lib/repo/sheets-client";
import type {
  DtoUser,
  RecapEntry,
  Ticket,
  TicketLog,
  UatItem,
  WorkTask,
} from "../src/types/domain";

interface LocalDb {
  users: DtoUser[];
  tickets: Ticket[];
  workTasks: WorkTask[];
  uatItems: UatItem[];
  logs: TicketLog[];
  recapEntries: RecapEntry[];
}

const LOCAL_DB_PATH = path.join(process.cwd(), "data", "local-db.json");
const OUTPUT_XLSX_PATH = path.join(
  process.cwd(),
  "data",
  "Master Ruang DTO - Google Sheets.xlsx"
);

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");
}

function colLetters(index0: number): string {
  let n = index0 + 1;
  let s = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function buildWorksheetXml(headers: readonly string[], rows: string[][]): string {
  const allRows = [headers as string[], ...rows];
  const rowsXml = allRows
    .map((cells, rIdx) => {
      const rowNum = rIdx + 1;
      const styleAttr = rIdx === 0 ? ' s="1"' : "";
      const cellsXml = cells
        .map((val, cIdx) => {
          const ref = `${colLetters(cIdx)}${rowNum}`;
          const safe = escapeXml(val ?? "");
          return `<c r="${ref}" t="inlineStr"${styleAttr}><is><t xml:space="preserve">${safe}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowNum}">${cellsXml}</row>`;
    })
    .join("");

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<sheetData>${rowsXml}</sheetData>` +
    `</worksheet>`
  );
}

interface ZipEntry {
  name: string;
  data: Buffer;
}

function buildZip(entries: ZipEntry[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const uncompressed = entry.data;
    const compressed = zlib.deflateRawSync(uncompressed);
    const crc = zlib.crc32(uncompressed) >>> 0;

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(uncompressed.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    localParts.push(local, compressed);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(uncompressed.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    centralParts.push(central);
    offset += local.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

async function main() {
  const raw = await fs.readFile(LOCAL_DB_PATH, "utf8");
  const db = JSON.parse(raw) as LocalDb;

  const sheets: Array<{ name: string; headers: readonly string[]; rows: string[][] }> = [
    {
      name: "users",
      headers: SHEET_HEADERS.users,
      rows: db.users.map((u) => [
        u.nik,
        u.name,
        u.full_name,
        u.focus,
        u.role,
        u.password_hash,
        String(u.is_active),
        u.created_at,
      ]),
    },
    {
      name: "tickets",
      headers: SHEET_HEADERS.tickets,
      rows: db.tickets.map((t) => [
        t.ticket_id,
        t.source_type,
        t.period_month,
        t.work_scope,
        t.unit,
        t.work_type,
        t.title,
        t.description,
        t.pillar,
        t.platform,
        t.analytics_type,
        t.query_doc_url,
        t.deliverable_url,
        t.requester_name,
        t.requester_wa,
        t.executor_nik,
        t.date_str,
        t.status,
        t.uat_token,
        String(t.revision_count),
        String(t.current_uat_cycle),
        t.created_at ?? "",
        t.updated_at,
        String(t.version),
        t.form_type ?? "",
        t.form_payload ? JSON.stringify(t.form_payload) : "",
        t.attachment_url ?? "",
        t.attachment_name ?? "",
      ]),
    },
    {
      name: "work_tasks",
      headers: SHEET_HEADERS.work_tasks,
      rows: db.workTasks.map((w) => [
        w.task_id,
        w.ticket_id,
        w.title,
        String(w.is_done),
        w.created_by_nik,
        w.created_at,
      ]),
    },
    {
      name: "uat_items",
      headers: SHEET_HEADERS.uat_items,
      rows: db.uatItems.map((i) => [
        i.item_id,
        i.ticket_id,
        String(i.uat_cycle),
        String(i.order_no),
        i.criterion,
        i.status,
        i.reviewer_note,
        i.checked_at,
      ]),
    },
    {
      name: "ticket_logs",
      headers: SHEET_HEADERS.ticket_logs,
      rows: db.logs.map((l) => [
        l.log_id,
        l.ticket_id,
        l.actor_name,
        l.action,
        l.from_status,
        l.to_status,
        l.note,
        l.created_at,
      ]),
    },
    {
      name: "recap_entries",
      headers: SHEET_HEADERS.recap_entries,
      rows: db.recapEntries.map((r) => [
        r.recap_id,
        r.source_ticket_id ?? "",
        r.period_month ?? "",
        r.work_scope ?? "",
        r.unit ?? "",
        r.work_type ?? "",
        r.title,
        r.description ?? "",
        r.pillar ?? "",
        r.platform ?? "",
        r.analytics_type ?? "",
        r.query_doc_url ?? "",
        r.deliverable_url ?? "",
        r.executor_nik ?? "",
        r.date_str ?? "",
        r.created_at,
        r.updated_at,
      ]),
    },
    {
      name: "Unit",
      headers: ["unit"],
      rows: DEFAULT_UNIT_OPTIONS.map((u) => [u]),
    },
    {
      name: "MASTER_USER",
      headers: ["nik", "name", "full_name", "focus", "role", "is_active", "created_at"],
      rows: db.users.map((u) => [
        u.nik,
        u.name,
        u.full_name,
        u.focus,
        u.role,
        String(u.is_active),
        u.created_at,
      ]),
    },
    {
      name: "MASTER_FORM",
      headers: [
        "form_type",
        "work_type",
        "subtitle",
        "field_key",
        "field_label",
        "input_type",
        "options",
      ],
      rows: (() => {
        const commonFields: Array<[string, string, string, string]> = [
          ["requester_name", "Nama Pemohon", "text", ""],
          ["requester_wa", "No. WhatsApp", "text", ""],
          [
            "requester_role",
            FORM_PAYLOAD_LABELS.requester_role,
            "select",
            REQUESTER_ROLE_OPTIONS.join(" | "),
          ],
          ["unit", "Unit / Instalasi", "select", DEFAULT_UNIT_OPTIONS.join(" | ")],
          ["title", "Judul Permintaan", "text", ""],
          ["goal", FORM_PAYLOAD_LABELS.goal, "textarea", ""],
          ["end_user", FORM_PAYLOAD_LABELS.end_user, "text", ""],
          ["priority", FORM_PAYLOAD_LABELS.priority, "select", PRIORITY_OPTIONS.join(" | ")],
          ["priority_reason", FORM_PAYLOAD_LABELS.priority_reason, "textarea", ""],
          ["needed_date", FORM_PAYLOAD_LABELS.needed_date, "date", ""],
        ];
        const specificFields: Record<string, Array<[string, string, string, string]>> = {
          "Permintaan Dashboard": [
            ["dashboard_rows", FORM_PAYLOAD_LABELS.dashboard_rows, "table(scope, insight)", ""],
            ["period_mode", FORM_PAYLOAD_LABELS.period_mode, "text", ""],
            ["access_scope", FORM_PAYLOAD_LABELS.access_scope, "text", ""],
          ],
          "Permintaan Form": [
            [
              "form_fields",
              FORM_PAYLOAD_LABELS.form_fields,
              "table(name, type, options, required, validation)",
              FORM_FIELD_TYPES.join(" | "),
            ],
            ["approval_flow", FORM_PAYLOAD_LABELS.approval_flow, "textarea", ""],
            [
              "form_outputs",
              FORM_PAYLOAD_LABELS.form_outputs,
              "checkbox_group",
              FORM_OUTPUT_OPTIONS.join(" | "),
            ],
          ],
          "Permintaan Data": [
            [
              "data_purpose",
              FORM_PAYLOAD_LABELS.data_purpose,
              "select",
              DATA_PURPOSE_OPTIONS.join(" | "),
            ],
            ["data_columns", FORM_PAYLOAD_LABELS.data_columns, "table(name, note)", ""],
            ["period_start", FORM_PAYLOAD_LABELS.period_start, "date", ""],
            ["period_end", FORM_PAYLOAD_LABELS.period_end, "date", ""],
            ["filter_criteria", FORM_PAYLOAD_LABELS.filter_criteria, "textarea", ""],
            [
              "output_format",
              FORM_PAYLOAD_LABELS.output_format,
              "select",
              DATA_FORMAT_OPTIONS.join(" | "),
            ],
          ],
          Jotform: [["detail_notes", FORM_PAYLOAD_LABELS.detail_notes, "textarea", ""]],
          Alur: [["detail_notes", FORM_PAYLOAD_LABELS.detail_notes, "textarea", ""]],
        };

        const out: string[][] = [];
        for (const ft of REQUEST_FORM_TYPES) {
          const allFields = [...commonFields, ...(specificFields[ft.value] ?? [])];
          for (const [key, label, inputType, options] of allFields) {
            out.push([ft.value, ft.workType, ft.subtitle, key, label, inputType, options]);
          }
        }
        return out;
      })(),
    },
    {
      name: "MASTER_REMINDER",
      headers: ["form_type", "order_no", "reminder_title", "is_active"],
      rows: REQUEST_FORM_TYPES.flatMap((ft) =>
        (DEFAULT_WORK_TASKS_BY_FORM_TYPE[ft.value] ?? []).map((title, idx) => [
          ft.value,
          String(idx + 1),
          title,
          "true",
        ])
      ),
    },
    {
      name: "MASTER_UAT_TEMPLATE",
      headers: ["form_type", "order_no", "criterion", "default_status"],
      rows: REQUEST_FORM_TYPES.flatMap((ft) =>
        (DEFAULT_UAT_CRITERIA_BY_FORM_TYPE[ft.value] ?? []).map((criterion, idx) => [
          ft.value,
          String(idx + 1),
          criterion,
          "PASS",
        ])
      ),
    },
    {
      name: "MASTER_REKAP",
      headers: [...SHEET_HEADERS.MASTER_REKAP],
      rows: (() => {
        const maxLen = Math.max(
          DEFAULT_RECAP_MASTER.ruang_lingkup.length,
          DEFAULT_RECAP_MASTER.jenis_kegiatan.length,
          DEFAULT_RECAP_MASTER.digitalisasi.length,
          DEFAULT_RECAP_MASTER.jenis_digital.length,
          DEFAULT_RECAP_MASTER.analisis.length
        );
        return Array.from({ length: maxLen }, (_, idx) => [
          DEFAULT_RECAP_MASTER.ruang_lingkup[idx] ?? "",
          DEFAULT_RECAP_MASTER.jenis_kegiatan[idx] ?? "",
          DEFAULT_RECAP_MASTER.digitalisasi[idx] ?? "",
          DEFAULT_RECAP_MASTER.jenis_digital[idx] ?? "",
          DEFAULT_RECAP_MASTER.analisis[idx] ?? "",
        ]);
      })(),
    },
  ];

  const entries: ZipEntry[] = [];

  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    sheets
      .map(
        (_, i) =>
          `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
      )
      .join("") +
    `</Types>`;

  entries.push({ name: "[Content_Types].xml", data: Buffer.from(contentTypes, "utf8") });

  const rootRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;
  entries.push({ name: "_rels/.rels", data: Buffer.from(rootRels, "utf8") });

  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets>` +
    sheets
      .map(
        (s, i) =>
          `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join("") +
    `</sheets>` +
    `</workbook>`;
  entries.push({ name: "xl/workbook.xml", data: Buffer.from(workbookXml, "utf8") });

  const wbRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    sheets
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
      )
      .join("") +
    `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `</Relationships>`;
  entries.push({ name: "xl/_rels/workbook.xml.rels", data: Buffer.from(wbRels, "utf8") });

  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<fonts count="2">` +
    `<font><sz val="11"/><name val="Calibri"/></font>` +
    `<font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font>` +
    `</fonts>` +
    `<fills count="3">` +
    `<fill><patternFill patternType="none"/></fill>` +
    `<fill><patternFill patternType="gray125"/></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FF0A1931"/></patternFill></fill>` +
    `</fills>` +
    `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="2">` +
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
    `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
    `</cellXfs>` +
    `</styleSheet>`;
  entries.push({ name: "xl/styles.xml", data: Buffer.from(stylesXml, "utf8") });

  sheets.forEach((s, i) => {
    const xml = buildWorksheetXml(s.headers, s.rows);
    entries.push({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: Buffer.from(xml, "utf8"),
    });
  });

  const zipBuf = buildZip(entries);
  await fs.writeFile(OUTPUT_XLSX_PATH, zipBuf);

  console.log(`Master workbook dibuat: ${OUTPUT_XLSX_PATH}`);
  for (const s of sheets) {
    console.log(`- ${s.name}: ${s.rows.length} baris (${s.headers.length} kolom)`);
  }
}

main().catch((err) => {
  console.error("Gagal export master xlsx:", err);
  process.exit(1);
});
