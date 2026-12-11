import { google, type sheets_v4 } from "googleapis";

export const SHEET_HEADERS = {
  users: [
    "nik",
    "name",
    "full_name",
    "focus",
    "role",
    "password_hash",
    "is_active",
    "created_at",
  ],
  tickets: [
    "ticket_id",
    "source_type",
    "period_month",
    "work_scope",
    "unit",
    "work_type",
    "title",
    "description",
    "pillar",
    "platform",
    "analytics_type",
    "query_doc_url",
    "deliverable_url",
    "requester_name",
    "requester_wa",
    "executor_nik",
    "date_str",
    "status",
    "uat_token",
    "revision_count",
    "current_uat_cycle",
    "created_at",
    "updated_at",
    "version",
    "form_type",
    "form_payload_json",
    "attachment_url",
    "attachment_name",
  ],
  work_tasks: [
    "task_id",
    "ticket_id",
    "title",
    "is_done",
    "created_by_nik",
    "created_at",
  ],
  uat_items: [
    "item_id",
    "ticket_id",
    "uat_cycle",
    "order_no",
    "criterion",
    "status",
    "reviewer_note",
    "checked_at",
  ],
  ticket_logs: [
    "log_id",
    "ticket_id",
    "actor_name",
    "action",
    "from_status",
    "to_status",
    "note",
    "created_at",
  ],
  recap_entries: [
    "recap_id",
    "source_ticket_id",
    "period_month",
    "work_scope",
    "unit",
    "work_type",
    "title",
    "description",
    "pillar",
    "platform",
    "analytics_type",
    "query_doc_url",
    "deliverable_url",
    "executor_nik",
    "date_str",
    "created_at",
    "updated_at",
  ],
  notifications: [
    "notif_id",
    "type",
    "ticket_id",
    "recipient_nik",
    "actor_name",
    "title",
    "message",
    "read_by_niks",
    "created_at",
  ],
  Unit: ["unit"],
  MASTER_USER: [
    "nik",
    "name",
    "full_name",
    "focus",
    "role",
    "is_active",
    "created_at",
  ],
  MASTER_FORM: [
    "form_type",
    "work_type",
    "subtitle",
    "field_key",
    "field_label",
    "input_type",
    "options",
  ],
  MASTER_REMINDER: [
    "form_type",
    "order_no",
    "reminder_title",
    "is_active",
  ],
  MASTER_UAT_TEMPLATE: [
    "form_type",
    "order_no",
    "criterion",
    "default_status",
  ],
  MASTER_REKAP: [
    "ruang_lingkup",
    "jenis_kegiatan",
    "digitalisasi",
    "jenis_digital",
    "analisis",
  ],
} as const;

export type SheetTabName = keyof typeof SHEET_HEADERS;

export interface SheetRowRecord {
  rowNumber: number; // 1-based sheet row index (data starts at 2)
  data: Record<string, string>;
}

const NOTIF_CACHE_TTL_MS = 15_000;
const OP_CACHE_TTL_MS = 30_000;
const MASTER_CACHE_TTL_MS = 5 * 60_000;

type TabReadResult = { headers: string[]; rows: SheetRowRecord[] };
const tabCache = new Map<string, { expiresAt: number; headers: string[]; rows: SheetRowRecord[] }>();
const inFlightReads = new Map<string, Promise<TabReadResult>>();

let cachedSheetsKey = "";
let cachedSheetsApi: sheets_v4.Sheets | null = null;

function isMasterTab(tab: SheetTabName): boolean {
  return tab === "Unit" || tab.startsWith("MASTER_");
}

function getTabTtlMs(tab: SheetTabName): number {
  if (tab === "notifications") return NOTIF_CACHE_TTL_MS;
  return isMasterTab(tab) ? MASTER_CACHE_TTL_MS : OP_CACHE_TTL_MS;
}

function getSpreadsheetId(): string {
  const id = process.env.GOOGLE_SPREADSHEET_ID;
  if (!id) throw new Error("GOOGLE_SPREADSHEET_ID belum dikonfigurasi.");
  return id;
}

function getSheetsApi(): sheets_v4.Sheets {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_PRIVATE_KEY;
  if (!email || !rawKey) {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY belum dikonfigurasi.");
  }
  const cacheKey = `${email}::${rawKey}`;
  if (cachedSheetsApi && cachedSheetsKey === cacheKey) {
    return cachedSheetsApi;
  }
  const auth = new google.auth.JWT({
    email,
    key: rawKey.replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  cachedSheetsKey = cacheKey;
  cachedSheetsApi = google.sheets({ version: "v4", auth });
  return cachedSheetsApi;
}

async function withRetry<T>(fn: () => Promise<T>, retries = 3): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err: unknown) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? Number((err as { code?: unknown }).code)
          : 0;
      if ((code === 429 || code === 503) && attempt < retries) {
        const delayMs = 350 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delayMs));
        attempt += 1;
        continue;
      }
      throw err;
    }
  }
}

function colIndexToLetter(idx: number): string {
  let n = idx + 1;
  let col = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}

export function invalidateTabCache(tab: SheetTabName): void {
  tabCache.delete(tab);
}

function parseSheetValues(tab: SheetTabName, values: string[][]): TabReadResult {
  const headers = (values[0] ?? [...SHEET_HEADERS[tab]]).map((h) => String(h).trim());
  const rows: SheetRowRecord[] = [];

  for (let i = 1; i < values.length; i++) {
    const rawRow = values[i];
    if (!rawRow || rawRow.every((cell) => String(cell ?? "").trim() === "")) continue;
    const data: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      data[headers[c]] = String(rawRow[c] ?? "");
    }
    rows.push({ rowNumber: i + 1, data });
  }

  return { headers, rows };
}

export async function readTabRows(tab: SheetTabName): Promise<TabReadResult> {
  const cached = tabCache.get(tab);
  if (cached && cached.expiresAt > Date.now()) {
    return { headers: cached.headers, rows: cached.rows };
  }

  const pending = inFlightReads.get(tab);
  if (pending) return pending;

  const task = (async () => {
    const sheets = getSheetsApi();
    const spreadsheetId = getSpreadsheetId();
    const res = await withRetry(() =>
      sheets.spreadsheets.values.get({
        spreadsheetId,
        range: `${tab}!A:AZ`,
      })
    );

    const parsed = parseSheetValues(tab, (res.data.values ?? []) as string[][]);
    tabCache.set(tab, {
      expiresAt: Date.now() + getTabTtlMs(tab),
      headers: parsed.headers,
      rows: parsed.rows,
    });
    return parsed;
  })();

  inFlightReads.set(tab, task);
  try {
    return await task;
  } finally {
    inFlightReads.delete(tab);
  }
}

export async function readMultipleTabs<T extends SheetTabName>(
  tabs: readonly T[]
): Promise<Record<T, TabReadResult>> {
  const now = Date.now();
  const result = {} as Record<T, TabReadResult>;
  const missingTabs: T[] = [];

  for (const tab of tabs) {
    const cached = tabCache.get(tab);
    if (cached && cached.expiresAt > now) {
      result[tab] = { headers: cached.headers, rows: cached.rows };
    } else if (!missingTabs.includes(tab)) {
      missingTabs.push(tab);
    }
  }

  if (missingTabs.length === 0) {
    return result;
  }

  if (missingTabs.length === 1) {
    result[missingTabs[0]] = await readTabRows(missingTabs[0]);
    return result;
  }

  try {
    const sheets = getSheetsApi();
    const spreadsheetId = getSpreadsheetId();
    const res = await withRetry(() =>
      sheets.spreadsheets.values.batchGet({
        spreadsheetId,
        ranges: missingTabs.map((t) => `${t}!A:AZ`),
      })
    );

    const valueRanges = res.data.valueRanges ?? [];
    for (let i = 0; i < missingTabs.length; i++) {
      const tab = missingTabs[i];
      const values = (valueRanges[i]?.values ?? []) as string[][];
      const parsed = parseSheetValues(tab, values);
      tabCache.set(tab, {
        expiresAt: Date.now() + getTabTtlMs(tab),
        headers: parsed.headers,
        rows: parsed.rows,
      });
      result[tab] = parsed;
    }
    return result;
  } catch {
    const fallback = await Promise.all(missingTabs.map((t) => readTabRows(t)));
    for (let i = 0; i < missingTabs.length; i++) {
      result[missingTabs[i]] = fallback[i];
    }
    return result;
  }
}

export async function readTabRowsOptional(tab: SheetTabName): Promise<TabReadResult> {
  const cached = tabCache.get(tab);
  if (cached && cached.expiresAt > Date.now()) {
    return { headers: cached.headers, rows: cached.rows };
  }
  try {
    return await readTabRows(tab);
  } catch {
    const empty: TabReadResult = { headers: [], rows: [] };
    tabCache.set(tab, {
      expiresAt: Date.now() + OP_CACHE_TTL_MS,
      headers: [],
      rows: [],
    });
    return empty;
  }
}

export async function appendTabRow(
  tab: SheetTabName,
  record: Record<string, string>
): Promise<void> {
  const { headers } = await readTabRows(tab);
  const rowValues = headers.map((h) => record[h] ?? "");
  const sheets = getSheetsApi();
  const spreadsheetId = getSpreadsheetId();

  await withRetry(() =>
    sheets.spreadsheets.values.append({
      spreadsheetId,
      range: `${tab}!A1`,
      valueInputOption: "RAW",
      insertDataOption: "INSERT_ROWS",
      requestBody: { values: [rowValues] },
    })
  );

  invalidateTabCache(tab);
}

export async function updateTabRow(
  tab: SheetTabName,
  rowNumber: number,
  headers: string[],
  record: Record<string, string>
): Promise<void> {
  const rowValues = headers.map((h) => record[h] ?? "");
  const lastCol = colIndexToLetter(Math.max(headers.length - 1, 0));
  const sheets = getSheetsApi();
  const spreadsheetId = getSpreadsheetId();

  await withRetry(() =>
    sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${tab}!A${rowNumber}:${lastCol}${rowNumber}`,
      valueInputOption: "RAW",
      requestBody: { values: [rowValues] },
    })
  );

  invalidateTabCache(tab);
}

export async function deleteTabRow(tab: SheetTabName, rowNumber: number): Promise<void> {
  const sheets = getSheetsApi();
  const spreadsheetId = getSpreadsheetId();
  const meta = await withRetry(() => sheets.spreadsheets.get({ spreadsheetId }));
  const sheet = meta.data.sheets?.find((s) => s.properties?.title === tab);
  const sheetId = sheet?.properties?.sheetId;
  if (sheetId === undefined || sheetId === null) {
    throw new Error(`Tab ${tab} tidak ditemukan di spreadsheet.`);
  }

  await withRetry(() =>
    sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: "ROWS",
                startIndex: rowNumber - 1,
                endIndex: rowNumber,
              },
            },
          },
        ],
      },
    })
  );

  invalidateTabCache(tab);
}

export async function ensureSpreadsheetSchema(): Promise<void> {
  const sheets = getSheetsApi();
  const spreadsheetId = getSpreadsheetId();
  const meta = await withRetry(() => sheets.spreadsheets.get({ spreadsheetId }));
  const existingTitles = new Set(
    (meta.data.sheets ?? []).map((s) => s.properties?.title).filter(Boolean)
  );

  const missingTabs = (Object.keys(SHEET_HEADERS) as SheetTabName[]).filter(
    (t) => !existingTitles.has(t)
  );

  if (missingTabs.length > 0) {
    await withRetry(() =>
      sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: {
          requests: missingTabs.map((title) => ({
            addSheet: { properties: { title } },
          })),
        },
      })
    );
  }

  for (const tab of Object.keys(SHEET_HEADERS) as SheetTabName[]) {
    const res = await withRetry(() =>
      sheets.spreadsheets.values.get({
        spreadsheetId,
        range: `${tab}!A1:AZ1`,
      })
    );
    const firstRow = res.data.values?.[0] ?? [];
    if (firstRow.length === 0) {
      await withRetry(() =>
        sheets.spreadsheets.values.update({
          spreadsheetId,
          range: `${tab}!A1`,
          valueInputOption: "RAW",
          requestBody: { values: [[...SHEET_HEADERS[tab]]] },
        })
      );
    }
    invalidateTabCache(tab);
  }
  tabCache.clear();
}
