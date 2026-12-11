import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { getDefaultWorkTasksForFormType } from "../form-templates";
import {
  addReadByNik,
  isNotificationForUser,
  parseReadByNiks,
  toUserNotifications,
} from "../notifications";
import type {
  DtoUser,
  NotificationItem,
  PublicDtoUser,
  RecapEntry,
  Ticket,
  TicketDetail,
  TicketLog,
  TicketSummary,
  UatItem,
  UatItemStatus,
  UserNotification,
  WorkTask,
} from "@/types/domain";
import {
  ConflictError,
  type CreateNotificationInput,
  type CreateRecapInput,
  type CreateTicketInput,
  type DataRepository,
  type UpdateRecapInput,
  type UpdateTicketInput,
  type UpdateUserInput,
} from "./types";

interface LocalDb {
  users: DtoUser[];
  tickets: Ticket[];
  workTasks: WorkTask[];
  uatItems: UatItem[];
  logs: TicketLog[];
  recapEntries?: RecapEntry[];
  notifications?: NotificationItem[];
}

const DB_PATH = path.join(process.cwd(), "data", "local-db.json");

function stripPassword(u: DtoUser): PublicDtoUser {
  const { password_hash: _pw, ...rest } = u;
  return rest;
}

function createSeedDb(): LocalDb {
  const defaultHash = bcrypt.hashSync("dto123", 10);
  const now = new Date().toISOString();

  return {
    users: [
      {
        nik: "10884",
        name: "FADHIL",
        full_name: "M. Fadhil",
        focus: "Superset & Data Pipeline",
        role: "ADMIN",
        password_hash: defaultHash,
        is_active: true,
        created_at: now,
      },
      {
        nik: "10912",
        name: "FAJAR",
        full_name: "Fajar Pratama",
        focus: "Web App & AppScript",
        role: "EXECUTOR",
        password_hash: defaultHash,
        is_active: true,
        created_at: now,
      },
      {
        nik: "10945",
        name: "SARI",
        full_name: "Sari Dewi",
        focus: "Data & Visualisasi",
        role: "EXECUTOR",
        password_hash: defaultHash,
        is_active: true,
        created_at: now,
      },
    ],
    tickets: [
      {
        ticket_id: "REQ-042",
        source_type: "UNIT_REQUEST",
        period_month: "Desember 2026",
        work_scope: "TIM",
        unit: "RAWAT INAP",
        work_type: "VISUALISASI",
        title: "DASHBOARD MONITORING EKLAIM RANAP",
        description:
          "dashboard monitoring e-klaim rawat inap: perbandingan tarif RS vs INA-CBG (surplus/defisit, CRR%, ALOS), tren bulanan, kinerja per ruangan, top 10 INA-CBG defisit & per spesialis",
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
        uat_token: "tk_eklaim42_demo",
        revision_count: 1,
        current_uat_cycle: 2,
        updated_at: now,
        version: 3,
      },
      {
        ticket_id: "REQ-043",
        source_type: "UNIT_REQUEST",
        period_month: "Desember 2026",
        work_scope: "TIM",
        unit: "IGD",
        work_type: "VISUALISASI",
        title: "MONITORING RESPONSE TIME TRIAGE IGD",
        description:
          "Pantau waktu tunggu pasien dari registrasi sampai asesmen dokter per shift dan kategori triase.",
        pillar: "DIGITAL",
        platform: "SUPERSET",
        analytics_type: "DESCRIPTIVE",
        query_doc_url: "https://herbariumm.netlify.app/?detail=qry_igd_triage_01",
        deliverable_url: "http://192.168.0.88:8088/superset/dashboard/420/",
        requester_name: "dr. Rina (IGD)",
        requester_wa: "081298765432",
        executor_nik: "10884",
        date_str: "05/12/2026",
        status: "IN_PROGRESS",
        uat_token: "tk_igd43_demo",
        revision_count: 0,
        current_uat_cycle: 0,
        updated_at: now,
        version: 2,
      },
      {
        ticket_id: "REQ-044",
        source_type: "UNIT_REQUEST",
        period_month: "Desember 2026",
        work_scope: "INDIVIDU",
        unit: "FARMASI",
        work_type: "APLIKASI",
        title: "REKAP OTOMATIS STOK OBAT MENDEKATI EXPIRED",
        description:
          "Notifikasi mingguan daftar obat dengan sisa masa simpan di bawah 90 hari per gudang.",
        pillar: "DIGITAL",
        platform: "APPSCRIPT",
        analytics_type: "OPERATIONAL",
        query_doc_url: "https://herbariumm.netlify.app/?detail=qry_farmasi_exp_09",
        deliverable_url: "https://script.google.com/d/farmasi-expired-alert",
        requester_name: "Apt. Hendra",
        requester_wa: "081355667788",
        executor_nik: "10912",
        date_str: "06/12/2026",
        status: "REVISION",
        uat_token: "tk_farmasi44_demo",
        revision_count: 1,
        current_uat_cycle: 1,
        updated_at: now,
        version: 2,
      },
      {
        ticket_id: "REQ-045",
        source_type: "UNIT_REQUEST",
        period_month: "",
        work_scope: "",
        unit: "REKAM MEDIS",
        work_type: "VISUALISASI",
        title: "DASHBOARD KELENGKAPAN PENGISIAN E-RM 24 JAM",
        description:
          "Persentase resume medis terisi lengkap dalam 24 jam setelah pasien pulang per DPJP.",
        pillar: "",
        platform: "",
        analytics_type: "",
        query_doc_url: "",
        deliverable_url: "",
        requester_name: "Kepala RM",
        requester_wa: "081511223344",
        executor_nik: "",
        date_str: "",
        status: "SUBMITTED",
        uat_token: "tk_erm45_demo",
        revision_count: 0,
        current_uat_cycle: 0,
        updated_at: now,
        version: 1,
      },
      {
        ticket_id: "DTO-011",
        source_type: "INTERNAL_TASK",
        period_month: "Desember 2026",
        work_scope: "INDIVIDU",
        unit: "DTO",
        work_type: "APLIKASI",
        title: "OPTIMASI INDEX QUERY VIEW BILLING RANAP",
        description:
          "Refactoring query materialized view billing rawat inap agar refresh Superset di bawah 5 detik.",
        pillar: "DIGITAL",
        platform: "POSTGRESQL",
        analytics_type: "OPERATIONAL",
        query_doc_url: "https://herbariumm.netlify.app/?detail=qry_billing_opt_11",
        deliverable_url: "",
        requester_name: "Internal DTO",
        requester_wa: "",
        executor_nik: "10884",
        date_str: "02/12/2026",
        status: "DONE",
        uat_token: "tk_dto11_internal",
        revision_count: 0,
        current_uat_cycle: 0,
        updated_at: now,
        version: 2,
      },
    ],
    workTasks: [
      {
        task_id: "WT-1",
        ticket_id: "REQ-042",
        title: "Susun query perbandingan tarif RS vs INA-CBG di Herbarium",
        is_done: true,
        created_by_nik: "10884",
        created_at: now,
      },
      {
        task_id: "WT-2",
        ticket_id: "REQ-042",
        title: "Build chart tren bulanan, CRR%, ALOS & Top 10 defisit di Superset",
        is_done: true,
        created_by_nik: "10884",
        created_at: now,
      },
      {
        task_id: "WT-3",
        ticket_id: "REQ-043",
        title: "Validasi timestamp triase IGD di SIMRS",
        is_done: true,
        created_by_nik: "10884",
        created_at: now,
      },
      {
        task_id: "WT-4",
        ticket_id: "REQ-043",
        title: "Buat chart distribusi waktu tunggu per shift",
        is_done: false,
        created_by_nik: "10884",
        created_at: now,
      },
      {
        task_id: "WT-5",
        ticket_id: "REQ-044",
        title: "Revisi UAT: pisahkan sheet gudang IGD dan gudang utama",
        is_done: false,
        created_by_nik: "SYSTEM",
        created_at: now,
      },
    ],
    uatItems: [
      {
        item_id: "UAT-1",
        ticket_id: "REQ-042",
        uat_cycle: 2,
        order_no: 1,
        criterion: "Angka surplus/defisit, CRR%, dan ALOS sesuai rekapan kasir",
        status: "PASS",
        reviewer_note: "",
        checked_at: now,
      },
      {
        item_id: "UAT-2",
        ticket_id: "REQ-042",
        uat_cycle: 2,
        order_no: 2,
        criterion: "Filter kinerja per ruangan & spesialis berfungsi akurat",
        status: "PASS",
        reviewer_note: "",
        checked_at: now,
      },
      {
        item_id: "UAT-3",
        ticket_id: "REQ-042",
        uat_cycle: 2,
        order_no: 3,
        criterion: "Top 10 INA-CBG defisit tampil urut dari defisit terbesar",
        status: "PASS",
        reviewer_note: "",
        checked_at: now,
      },
    ],
    logs: [
      {
        log_id: "LOG-1",
        ticket_id: "REQ-042",
        actor_name: "FADHIL",
        action: "SUBMIT_UAT",
        from_status: "REVISION",
        to_status: "UAT_REVIEW",
        note: "Kirim UAT ke-2 setelah perbaikan filter ruangan.",
        created_at: now,
      },
    ],
  };
}

let writeQueue: Promise<unknown> = Promise.resolve();

function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => {});
  return next;
}

async function readDb(): Promise<LocalDb> {
  try {
    const raw = await fs.readFile(DB_PATH, "utf-8");
    const parsed = JSON.parse(raw) as LocalDb;
    if (!Array.isArray(parsed.recapEntries)) parsed.recapEntries = [];
    return parsed;
  } catch {
    const seed = createSeedDb();
    await fs.mkdir(path.dirname(DB_PATH), { recursive: true });
    await fs.writeFile(DB_PATH, JSON.stringify(seed, null, 2), "utf-8");
    return seed;
  }
}

async function writeDb(db: LocalDb): Promise<void> {
  await fs.mkdir(path.dirname(DB_PATH), { recursive: true });
  await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), "utf-8");
}

function nextTicketId(tickets: Ticket[], sourceType: Ticket["source_type"]): string {
  const prefix = sourceType === "INTERNAL_TASK" ? "DTO" : "REQ";
  let maxNum = sourceType === "INTERNAL_TASK" ? 11 : 45;
  for (const t of tickets) {
    if (t.ticket_id.startsWith(`${prefix}-`)) {
      const n = Number.parseInt(t.ticket_id.slice(prefix.length + 1), 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(3, "0")}`;
}

export class LocalJsonRepository implements DataRepository {
  async listUsers(): Promise<PublicDtoUser[]> {
    const db = await readDb();
    return db.users.filter((u) => u.is_active).map(stripPassword);
  }

  async findUserByNik(nik: string): Promise<DtoUser | null> {
    const db = await readDb();
    const found = db.users.find((u) => u.nik === nik.trim() && u.is_active);
    return found ?? null;
  }

  async createUser(user: DtoUser): Promise<PublicDtoUser> {
    return withLock(async () => {
      const db = await readDb();
      const idx = db.users.findIndex((u) => u.nik === user.nik);
      if (idx >= 0) db.users[idx] = user;
      else db.users.push(user);
      await writeDb(db);
      return stripPassword(user);
    });
  }

  async listAllUsers(): Promise<PublicDtoUser[]> {
    const db = await readDb();
    return db.users.map(stripPassword);
  }

  async updateUser(nik: string, patch: UpdateUserInput): Promise<PublicDtoUser | null> {
    return withLock(async () => {
      const db = await readDb();
      const idx = db.users.findIndex((u) => u.nik === nik);
      if (idx === -1) return null;
      const cur = db.users[idx];
      const next: DtoUser = {
        ...cur,
        ...patch,
        name: patch.name !== undefined ? patch.name.trim().toUpperCase() : cur.name,
        full_name: patch.full_name !== undefined ? patch.full_name.trim() : cur.full_name,
        focus: patch.focus !== undefined ? patch.focus.trim() : cur.focus,
      };
      db.users[idx] = next;
      await writeDb(db);
      return stripPassword(next);
    });
  }

  async deleteUser(nik: string): Promise<boolean> {
    return withLock(async () => {
      const db = await readDb();
      const before = db.users.length;
      db.users = db.users.filter((u) => u.nik !== nik);
      if (db.users.length === before) return false;
      await writeDb(db);
      return true;
    });
  }

  async listTickets(): Promise<TicketSummary[]> {
    const db = await readDb();
    return db.tickets.map((t) => {
      const tasks = db.workTasks.filter((w) => w.ticket_id === t.ticket_id);
      const uat = db.uatItems.filter(
        (u) => u.ticket_id === t.ticket_id && u.uat_cycle === t.current_uat_cycle
      );
      return {
        ...t,
        work_task_total: tasks.length,
        work_task_done: tasks.filter((w) => w.is_done).length,
        uat_total: uat.length,
        uat_pass: uat.filter((u) => u.status === "PASS").length,
        uat_fail: uat.filter((u) => u.status === "FAIL").length,
      };
    });
  }

  async getTicketDetail(ticketId: string): Promise<TicketDetail | null> {
    const db = await readDb();
    const ticket = db.tickets.find((t) => t.ticket_id === ticketId);
    if (!ticket) return null;
    return {
      ticket,
      workTasks: db.workTasks.filter((w) => w.ticket_id === ticketId),
      uatItems: db.uatItems
        .filter((u) => u.ticket_id === ticketId)
        .sort((a, b) => a.uat_cycle - b.uat_cycle || a.order_no - b.order_no),
      logs: db.logs
        .filter((l) => l.ticket_id === ticketId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    };
  }

  async createTicket(input: CreateTicketInput): Promise<Ticket> {
    return withLock(async () => {
      const db = await readDb();
      const now = new Date().toISOString();
      const ticket: Ticket = {
        ticket_id: nextTicketId(db.tickets, input.source_type),
        source_type: input.source_type,
        period_month: input.period_month ?? "",
        work_scope: input.work_scope ?? "",
        unit: input.unit.trim().toUpperCase(),
        work_type: input.work_type.trim().toUpperCase(),
        title: input.title.trim().toUpperCase(),
        description: input.description.trim(),
        pillar: input.pillar ?? "",
        platform: input.platform ?? "",
        analytics_type: input.analytics_type ?? "",
        query_doc_url: input.query_doc_url ?? "",
        deliverable_url: input.deliverable_url ?? "",
        requester_name: input.requester_name.trim(),
        requester_wa: input.requester_wa.trim(),
        executor_nik: input.executor_nik ?? "",
        date_str: input.date_str ?? "",
        status: input.status ?? "SUBMITTED",
        uat_token: crypto.randomBytes(16).toString("hex"),
        revision_count: 0,
        current_uat_cycle: 0,
        created_at: now,
        updated_at: now,
        version: 1,
        form_type: input.form_type ?? "",
        form_payload: input.form_payload ?? undefined,
        attachment_url: input.attachment_url ?? "",
        attachment_name: input.attachment_name ?? "",
      };
      db.tickets.unshift(ticket);
      const defaultTasks = getDefaultWorkTasksForFormType(ticket.form_type);
      for (const taskTitle of defaultTasks) {
        db.workTasks.push({
          task_id: `WT-${crypto.randomBytes(4).toString("hex")}`,
          ticket_id: ticket.ticket_id,
          title: taskTitle,
          is_done: false,
          created_by_nik: ticket.executor_nik || "SYSTEM",
          created_at: now,
        });
      }
      await writeDb(db);
      return ticket;
    });
  }

  async updateTicket(
    ticketId: string,
    patch: UpdateTicketInput,
    expectedVersion?: number
  ): Promise<Ticket> {
    return withLock(async () => {
      const db = await readDb();
      const idx = db.tickets.findIndex((t) => t.ticket_id === ticketId);
      if (idx < 0) throw new Error(`Tiket ${ticketId} tidak ditemukan.`);
      const current = db.tickets[idx];
      if (expectedVersion !== undefined && current.version !== expectedVersion) {
        throw new ConflictError();
      }
      const updated: Ticket = {
        ...current,
        ...patch,
        updated_at: new Date().toISOString(),
        version: current.version + 1,
      };
      db.tickets[idx] = updated;
      await writeDb(db);
      return updated;
    });
  }

  async deleteTicket(ticketId: string): Promise<boolean> {
    return withLock(async () => {
      const db = await readDb();
      const before = db.tickets.length;
      db.tickets = db.tickets.filter((t) => t.ticket_id !== ticketId);
      if (db.tickets.length === before) return false;

      db.workTasks = db.workTasks.filter((w) => w.ticket_id !== ticketId);
      db.uatItems = db.uatItems.filter((u) => u.ticket_id !== ticketId);
      if (db.notifications) {
        db.notifications = db.notifications.filter((n) => n.ticket_id !== ticketId);
      }
      await writeDb(db);
      return true;
    });
  }

  async addWorkTask(ticketId: string, title: string, createdByNik: string): Promise<WorkTask> {
    return withLock(async () => {
      const db = await readDb();
      const task: WorkTask = {
        task_id: `WT-${crypto.randomBytes(4).toString("hex")}`,
        ticket_id: ticketId,
        title: title.trim(),
        is_done: false,
        created_by_nik: createdByNik,
        created_at: new Date().toISOString(),
      };
      db.workTasks.push(task);
      await writeDb(db);
      return task;
    });
  }

  async toggleWorkTask(ticketId: string, taskId: string): Promise<WorkTask | null> {
    return withLock(async () => {
      const db = await readDb();
      const task = db.workTasks.find((w) => w.ticket_id === ticketId && w.task_id === taskId);
      if (!task) return null;
      task.is_done = !task.is_done;
      await writeDb(db);
      return task;
    });
  }

  async updateWorkTaskTitle(
    ticketId: string,
    taskId: string,
    title: string
  ): Promise<WorkTask | null> {
    return withLock(async () => {
      const db = await readDb();
      const task = db.workTasks.find((w) => w.ticket_id === ticketId && w.task_id === taskId);
      if (!task) return null;
      task.title = title.trim();
      await writeDb(db);
      return task;
    });
  }

  async deleteWorkTask(ticketId: string, taskId: string): Promise<boolean> {
    return withLock(async () => {
      const db = await readDb();
      const before = db.workTasks.length;
      db.workTasks = db.workTasks.filter(
        (w) => !(w.ticket_id === ticketId && w.task_id === taskId)
      );
      if (db.workTasks.length === before) return false;
      await writeDb(db);
      return true;
    });
  }

  async replaceCycleUatItems(
    ticketId: string,
    cycle: number,
    criteria: string[]
  ): Promise<UatItem[]> {
    return withLock(async () => {
      const db = await readDb();
      db.uatItems = db.uatItems.filter(
        (u) => !(u.ticket_id === ticketId && u.uat_cycle === cycle)
      );
      const created: UatItem[] = criteria.map((criterion, idx) => ({
        item_id: `UAT-${crypto.randomBytes(4).toString("hex")}`,
        ticket_id: ticketId,
        uat_cycle: cycle,
        order_no: idx + 1,
        criterion: criterion.trim(),
        status: "PASS",
        reviewer_note: "",
        checked_at: "",
      }));
      db.uatItems.push(...created);
      await writeDb(db);
      return created;
    });
  }

  async updateUatItem(
    ticketId: string,
    itemId: string,
    status: UatItemStatus,
    reviewerNote: string
  ): Promise<UatItem | null> {
    return withLock(async () => {
      const db = await readDb();
      const item = db.uatItems.find((u) => u.ticket_id === ticketId && u.item_id === itemId);
      if (!item) return null;
      item.status = status;
      item.reviewer_note = reviewerNote.trim();
      item.checked_at = new Date().toISOString();
      await writeDb(db);
      return item;
    });
  }

  async appendLog(entry: Omit<TicketLog, "log_id" | "created_at">): Promise<TicketLog> {
    return withLock(async () => {
      const db = await readDb();
      const log: TicketLog = {
        ...entry,
        log_id: `LOG-${crypto.randomBytes(4).toString("hex")}`,
        created_at: new Date().toISOString(),
      };
      db.logs.push(log);
      await writeDb(db);
      return log;
    });
  }

  async listRecapEntries(): Promise<RecapEntry[]> {
    const db = await readDb();
    return [...(db.recapEntries ?? [])].sort((a, b) =>
      b.updated_at.localeCompare(a.updated_at)
    );
  }

  async createRecapEntry(input: CreateRecapInput): Promise<RecapEntry> {
    return withLock(async () => {
      const db = await readDb();
      const now = new Date().toISOString();
      const entry: RecapEntry = {
        recap_id: `RCP-${crypto.randomBytes(4).toString("hex")}`,
        source_ticket_id: input.source_ticket_id ?? "",
        period_month: input.period_month.trim(),
        work_scope: input.work_scope.trim(),
        unit: input.unit.trim().toUpperCase(),
        work_type: input.work_type.trim().toUpperCase(),
        title: input.title.trim().toUpperCase(),
        description: input.description.trim(),
        pillar: input.pillar.trim(),
        platform: input.platform.trim(),
        analytics_type: input.analytics_type.trim(),
        query_doc_url: input.query_doc_url.trim(),
        deliverable_url: input.deliverable_url.trim(),
        executor_nik: input.executor_nik.trim(),
        date_str: input.date_str.trim(),
        created_at: now,
        updated_at: now,
      };
      db.recapEntries = [entry, ...(db.recapEntries ?? [])];
      await writeDb(db);
      return entry;
    });
  }

  async updateRecapEntry(
    recapId: string,
    patch: UpdateRecapInput
  ): Promise<RecapEntry | null> {
    return withLock(async () => {
      const db = await readDb();
      const list = db.recapEntries ?? [];
      const idx = list.findIndex((r) => r.recap_id === recapId);
      if (idx === -1) return null;
      const cur = list[idx];
      const next: RecapEntry = {
        ...cur,
        ...patch,
        unit: patch.unit !== undefined ? patch.unit.trim().toUpperCase() : cur.unit,
        work_type:
          patch.work_type !== undefined ? patch.work_type.trim().toUpperCase() : cur.work_type,
        title: patch.title !== undefined ? patch.title.trim().toUpperCase() : cur.title,
        updated_at: new Date().toISOString(),
      };
      list[idx] = next;
      db.recapEntries = list;
      await writeDb(db);
      return next;
    });
  }

  async deleteRecapEntry(recapId: string): Promise<boolean> {
    return withLock(async () => {
      const db = await readDb();
      const list = db.recapEntries ?? [];
      const before = list.length;
      db.recapEntries = list.filter((r) => r.recap_id !== recapId);
      if (db.recapEntries.length === before) return false;
      await writeDb(db);
      return true;
    });
  }

  async listNotificationsForUser(
    nik: string,
    limit = 30
  ): Promise<{ notifications: UserNotification[]; unread_count: number }> {
    const db = await readDb();
    return toUserNotifications(db.notifications ?? [], nik, limit);
  }

  async createNotification(input: CreateNotificationInput): Promise<NotificationItem> {
    return withLock(async () => {
      const db = await readDb();
      const item: NotificationItem = {
        notif_id: `NTF-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
        type: input.type,
        ticket_id: input.ticket_id,
        recipient_nik: input.recipient_nik.trim() || "ALL",
        actor_name: input.actor_name,
        title: input.title,
        message: input.message,
        read_by_niks: "",
        created_at: new Date().toISOString(),
      };
      db.notifications = [...(db.notifications ?? []), item];
      await writeDb(db);
      return item;
    });
  }

  async markNotificationsRead(nik: string, notifIds?: string[]): Promise<number> {
    const userNik = nik.trim();
    if (!userNik) return 0;

    return withLock(async () => {
      const db = await readDb();
      const list = db.notifications ?? [];
      const targetIds = notifIds && notifIds.length > 0 ? new Set(notifIds) : null;
      let updatedCount = 0;

      db.notifications = list.map((item) => {
        if (!isNotificationForUser(item, userNik)) return item;
        if (targetIds && !targetIds.has(item.notif_id)) return item;
        if (parseReadByNiks(item.read_by_niks).includes(userNik)) return item;
        updatedCount += 1;
        return {
          ...item,
          read_by_niks: addReadByNik(item.read_by_niks, userNik),
        };
      });

      if (updatedCount > 0) {
        await writeDb(db);
      }
      return updatedCount;
    });
  }

  async deleteNotifications(nik: string, notifIds?: string[]): Promise<number> {
    const userNik = nik.trim();
    if (!userNik) return 0;

    return withLock(async () => {
      const db = await readDb();
      const list = db.notifications ?? [];
      const targetIds = notifIds && notifIds.length > 0 ? new Set(notifIds) : null;
      let deletedCount = 0;

      db.notifications = list.filter((item) => {
        if (!isNotificationForUser(item, userNik)) return true;
        if (targetIds && !targetIds.has(item.notif_id)) return true;
        deletedCount += 1;
        return false;
      });

      if (deletedCount > 0) {
        await writeDb(db);
      }
      return deletedCount;
    });
  }
}
