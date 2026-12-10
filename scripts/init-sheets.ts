import bcrypt from "bcryptjs";
import { ensureSpreadsheetSchema } from "../src/lib/repo/sheets-client";
import { GoogleSheetsRepository } from "../src/lib/repo/sheets-repo";

async function main() {
  console.log("Memastikan 5 tab & header di Google Spreadsheet...");
  await ensureSpreadsheetSchema();

  const repo = new GoogleSheetsRepository();
  const defaultHash = await bcrypt.hash("dto123", 10);
  const now = new Date().toISOString();

  const seedUsers = [
    {
      nik: "10884",
      name: "FADHIL",
      full_name: "M. Fadhil",
      focus: "Superset & Data Pipeline",
      role: "ADMIN" as const,
      password_hash: defaultHash,
      is_active: true,
      created_at: now,
    },
    {
      nik: "10912",
      name: "FAJAR",
      full_name: "Fajar Pratama",
      focus: "Web App & AppScript",
      role: "EXECUTOR" as const,
      password_hash: defaultHash,
      is_active: true,
      created_at: now,
    },
    {
      nik: "10945",
      name: "SARI",
      full_name: "Sari Dewi",
      focus: "Data & Visualisasi",
      role: "EXECUTOR" as const,
      password_hash: defaultHash,
      is_active: true,
      created_at: now,
    },
  ];

  for (const u of seedUsers) {
    const existing = await repo.findUserByNik(u.nik);
    if (!existing) {
      await repo.createUser(u);
      console.log(`+ Akun DTO dibuat: ${u.name} (NIK: ${u.nik}, password awal: dto123)`);
    } else {
      console.log(`= Akun DTO sudah ada: ${u.name} (NIK: ${u.nik})`);
    }
  }

  console.log("Inisialisasi Google Sheets selesai.");
}

main().catch((err) => {
  console.error("Gagal inisialisasi Google Sheets:", err);
  process.exit(1);
});
