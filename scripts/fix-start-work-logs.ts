import fs from "fs/promises";
import path from "path";
import { resolveFixedStartWorkLogNote } from "../src/lib/workflow";
import {
  readMultipleTabs,
  readTabRowsOptional,
  updateTabRow,
} from "../src/lib/repo/sheets-client";
import { GoogleSheetsRepository } from "../src/lib/repo/sheets-repo";
import type { DtoUser, NotificationItem, PublicDtoUser, Ticket, TicketLog } from "../src/types/domain";

interface LocalDbShape {
  users?: DtoUser[];
  tickets?: Ticket[];
  logs?: TicketLog[];
  notifications?: NotificationItem[];
  [key: string]: unknown;
}

function groupByTicketId<T extends { ticket_id: string }>(items: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    if (!item.ticket_id) continue;
    const list = map.get(item.ticket_id);
    if (list) {
      list.push(item);
    } else {
      map.set(item.ticket_id, [item]);
    }
  }
  return map;
}

function isPotentiallyMismatchedStartWork(note: string): boolean {
  return (
    /^Mulai dikerjakan oleh .+/.test(note) ||
    /^PIC diisi \([^)]+\) dan status otomatis menjadi Dikerjakan\.$/.test(note)
  );
}

async function fixLocalDb(dryRun: boolean): Promise<{ updated: number; skippedAmbiguous: number }> {
  const dbPath = path.join(process.cwd(), "data", "local-db.json");
  let raw = "";
  try {
    raw = await fs.readFile(dbPath, "utf8");
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
      console.log("[LOCAL] data/local-db.json tidak ditemukan, dilewati.");
      return { updated: 0, skippedAmbiguous: 0 };
    }
    throw err;
  }

  const db = JSON.parse(raw) as LocalDbShape;
  const usersByNik = new Map<string, Pick<PublicDtoUser, "nik" | "name">>(
    (db.users ?? []).map((u) => [u.nik, { nik: u.nik, name: u.name }])
  );
  const ticketsById = new Map<string, Ticket>((db.tickets ?? []).map((t) => [t.ticket_id, t]));
  const logsByTicket = groupByTicketId(db.logs ?? []);
  const notifsByTicket = groupByTicketId(db.notifications ?? []);

  let updated = 0;
  let skippedAmbiguous = 0;

  for (const log of db.logs ?? []) {
    const fixedNote = resolveFixedStartWorkLogNote({
      log,
      ticket: ticketsById.get(log.ticket_id),
      ticketLogs: logsByTicket.get(log.ticket_id) ?? [],
      ticketNotifications: notifsByTicket.get(log.ticket_id) ?? [],
      usersByNik,
    });

    if (fixedNote) {
      console.log(
        `[LOCAL] [${log.ticket_id}] [${log.log_id}] actor="${log.actor_name}" | "${log.note}" -> "${fixedNote}"`
      );
      if (!dryRun) {
        log.note = fixedNote;
      }
      updated += 1;
    } else if (
      (log.action === "START_WORK" || log.to_status === "IN_PROGRESS") &&
      isPotentiallyMismatchedStartWork(log.note)
    ) {
      const ticket = ticketsById.get(log.ticket_id);
      const currentPicName = ticket?.executor_nik
        ? usersByNik.get(ticket.executor_nik)?.name
        : "";
      if (
        currentPicName &&
        log.note.includes(log.actor_name) &&
        currentPicName.toLowerCase() !== log.actor_name.trim().toLowerCase()
      ) {
        skippedAmbiguous += 1;
      }
    }
  }

  if (!dryRun && updated > 0) {
    await fs.writeFile(dbPath, JSON.stringify(db, null, 2), "utf8");
  }

  console.log(
    `[LOCAL] Selesai (${dryRun ? "DRY-RUN" : "APPLIED"}): updated=${updated}, skippedAmbiguous=${skippedAmbiguous}`
  );
  return { updated, skippedAmbiguous };
}

async function fixGoogleSheets(dryRun: boolean): Promise<{ updated: number; skippedAmbiguous: number }> {
  const repo = new GoogleSheetsRepository();
  const users = await repo.listAllUsers();
  const usersByNik = new Map<string, Pick<PublicDtoUser, "nik" | "name">>(
    users.map((u) => [u.nik, { nik: u.nik, name: u.name }])
  );

  const [{ tickets, ticket_logs }, notifsTab] = await Promise.all([
    readMultipleTabs(["tickets", "ticket_logs"]),
    readTabRowsOptional("notifications"),
  ]);

  const ticketsById = new Map<string, Pick<Ticket, "ticket_id" | "executor_nik">>();
  for (const r of tickets.rows) {
    const ticketId = r.data.ticket_id ?? "";
    if (!ticketId) continue;
    ticketsById.set(ticketId, {
      ticket_id: ticketId,
      executor_nik: r.data.executor_nik ?? "",
    });
  }

  const allLogs: TicketLog[] = ticket_logs.rows.map((r) => ({
    log_id: r.data.log_id ?? "",
    ticket_id: r.data.ticket_id ?? "",
    actor_name: r.data.actor_name ?? "",
    action: r.data.action ?? "",
    from_status: r.data.from_status ?? "",
    to_status: r.data.to_status ?? "",
    note: r.data.note ?? "",
    created_at: r.data.created_at ?? "",
  }));

  const allNotifs: Array<
    Pick<NotificationItem, "type" | "ticket_id" | "actor_name" | "message" | "created_at">
  > = notifsTab.rows.map((r) => ({
    type: (r.data.type ?? "NEW_REQUEST") as NotificationItem["type"],
    ticket_id: r.data.ticket_id ?? "",
    actor_name: r.data.actor_name ?? "",
    message: r.data.message ?? "",
    created_at: r.data.created_at ?? "",
  }));

  const logsByTicket = groupByTicketId(allLogs);
  const notifsByTicket = groupByTicketId(allNotifs);

  let updated = 0;
  let skippedAmbiguous = 0;

  for (let i = 0; i < ticket_logs.rows.length; i += 1) {
    const row = ticket_logs.rows[i];
    const log = allLogs[i];

    const fixedNote = resolveFixedStartWorkLogNote({
      log,
      ticket: ticketsById.get(log.ticket_id),
      ticketLogs: logsByTicket.get(log.ticket_id) ?? [],
      ticketNotifications: notifsByTicket.get(log.ticket_id) ?? [],
      usersByNik,
    });

    if (fixedNote) {
      console.log(
        `[SHEETS] row=${row.rowNumber} [${log.ticket_id}] [${log.log_id}] actor="${log.actor_name}" | "${log.note}" -> "${fixedNote}"`
      );
      if (!dryRun) {
        await updateTabRow("ticket_logs", row.rowNumber, ticket_logs.headers, {
          ...row.data,
          note: fixedNote,
        });
      }
      updated += 1;
    } else if (
      (log.action === "START_WORK" || log.to_status === "IN_PROGRESS") &&
      isPotentiallyMismatchedStartWork(log.note)
    ) {
      const ticket = ticketsById.get(log.ticket_id);
      const currentPicName = ticket?.executor_nik
        ? usersByNik.get(ticket.executor_nik)?.name
        : "";
      if (
        currentPicName &&
        log.note.includes(log.actor_name) &&
        currentPicName.toLowerCase() !== log.actor_name.trim().toLowerCase()
      ) {
        skippedAmbiguous += 1;
      }
    }
  }

  console.log(
    `[SHEETS] Selesai (${dryRun ? "DRY-RUN" : "APPLIED"}): updated=${updated}, skippedAmbiguous=${skippedAmbiguous}`
  );
  return { updated, skippedAmbiguous };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has("--dry-run");
  const localOnly = args.has("--local-only");
  const sheetsOnly = args.has("--sheets-only");

  if (localOnly && sheetsOnly) {
    throw new Error("Gunakan salah satu: --local-only atau --sheets-only.");
  }

  if (!sheetsOnly) {
    await fixLocalDb(dryRun);
  }

  const shouldRunSheets =
    !localOnly &&
    (sheetsOnly || process.env.DATA_SOURCE === "sheets") &&
    Boolean(process.env.GOOGLE_SPREADSHEET_ID);

  if (shouldRunSheets) {
    await fixGoogleSheets(dryRun);
  } else if (!localOnly) {
    console.log(
      "[SHEETS] Dilewati (DATA_SOURCE bukan 'sheets' atau GOOGLE_SPREADSHEET_ID belum diset)."
    );
  }
}

main().catch((err) => {
  console.error("Gagal menjalankan backfill log START_WORK:", err);
  process.exit(1);
});
