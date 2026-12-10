import { google } from "googleapis";
import { DEFAULT_RECAP_MASTER } from "../src/lib/form-templates";
import {
  ensureSpreadsheetSchema,
  invalidateTabCache,
  readTabRows,
} from "../src/lib/repo/sheets-client";

async function main() {
  await ensureSpreadsheetSchema();

  const existing = await readTabRows("MASTER_REKAP");
  if (existing.rows.length > 0) {
    console.log(`Tab MASTER_REKAP sudah berisi ${existing.rows.length} baris, dilewati.`);
    return;
  }

  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_PRIVATE_KEY;
  if (!spreadsheetId || !email || !rawKey) {
    throw new Error("Variabel env Google Sheets belum lengkap.");
  }

  const maxLen = Math.max(
    DEFAULT_RECAP_MASTER.ruang_lingkup.length,
    DEFAULT_RECAP_MASTER.jenis_kegiatan.length,
    DEFAULT_RECAP_MASTER.digitalisasi.length,
    DEFAULT_RECAP_MASTER.jenis_digital.length,
    DEFAULT_RECAP_MASTER.analisis.length
  );

  const values = Array.from({ length: maxLen }, (_, idx) => [
    DEFAULT_RECAP_MASTER.ruang_lingkup[idx] ?? "",
    DEFAULT_RECAP_MASTER.jenis_kegiatan[idx] ?? "",
    DEFAULT_RECAP_MASTER.digitalisasi[idx] ?? "",
    DEFAULT_RECAP_MASTER.jenis_digital[idx] ?? "",
    DEFAULT_RECAP_MASTER.analisis[idx] ?? "",
  ]);

  const auth = new google.auth.JWT({
    email,
    key: rawKey.replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  const sheets = google.sheets({ version: "v4", auth });

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `MASTER_REKAP!A2:E${maxLen + 1}`,
    valueInputOption: "RAW",
    requestBody: { values },
  });

  invalidateTabCache("MASTER_REKAP");
  console.log(`Berhasil mengisi ${values.length} baris ke MASTER_REKAP.`);
}

main().catch((err) => {
  console.error("Gagal seed MASTER_REKAP:", err);
  process.exit(1);
});
