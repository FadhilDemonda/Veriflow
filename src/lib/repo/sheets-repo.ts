import crypto from "crypto";
import bcrypt from "bcryptjs";
import { getMasterWorkTasksByFormType } from "../master-data";
import {
  addReadByNik,
  isNotificationForUser,
  parseReadByNiks,
  toUserNotifications,
} from "../notifications";
import type {
  DtoUser,
  NotificationItem,
  NotificationType,
  PublicDtoUser,
  RecapEntry,
  Ticket,
  TicketDetail,
  TicketLog,
  TicketStatus,
  TicketSummary,
  UatItem,
  UatItemStatus,
  UserNotification,
  UserRole,
  WorkTask,
} from "@/types/domain";
import {
  appendTabRow,
  deleteTabRow,
  ensureSpreadsheetSchema,
  readMultipleTabs,
  readTabRows,
  readTabRowsOptional,
  updateTabRow,
  type SheetRowRecord,
} from "./sheets-client";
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

function toBool(v: string): boolean {
  return String(v).toLowerCase() === "true" || v === "1";
}

function toNum(v: string, fallback = 0): number {
  const n = Number.parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeRole(role: string): UserRole {
  const upper = role.trim().toUpperCase();
  if (upper === "ADMIN" || upper === "KOORDINATOR" || upper === "MANAJER") {
    return upper;
  }
  return "EXECUTOR";
}

function mapUser(r: Record<string, string>): DtoUser {
  return {
    nik: r.nik ?? "",
    name: r.name ?? "",
    full_name: r.full_name ?? "",
    focus: r.focus ?? "",
    role: normalizeRole(r.role ?? ""),
    password_hash: r.password_hash ?? "",
    is_active: toBool(r.is_active || "true"),
    created_at: r.created_at ?? "",
    avatar_url: r.avatar_url ?? "",
  };
}

function stripPassword(u: DtoUser): PublicDtoUser {
  const { password_hash: _pw, ...rest } = u;
  return rest;
}

async function syncMasterUserUpsert(user: PublicDtoUser): Promise<void> {
  try {
    const { headers, rows } = await readTabRowsOptional("MASTER_USER");
    if (headers.length === 0) return;
    const rec: Record<string, string> = {
      nik: user.nik,
      name: user.name,
      full_name: user.full_name,
      focus: user.focus,
      role: user.role,
      is_active: String(user.is_active),
      created_at: user.created_at,
    };
    const existing = rows.find((r) => (r.data.nik ?? "").trim() === user.nik.trim());
    if (existing) {
      await updateTabRow("MASTER_USER", existing.rowNumber, headers, rec);
    } else {
      await appendTabRow("MASTER_USER", rec);
    }
  } catch {
    /* MASTER_USER sync is best-effort */
  }
}

async function syncMasterUserDelete(nik: string): Promise<void> {
  try {
    const { rows } = await readTabRowsOptional("MASTER_USER");
    const row = rows.find((r) => (r.data.nik ?? "").trim() === nik.trim());
    if (row) {
      await deleteTabRow("MASTER_USER", row.rowNumber);
    }
  } catch {
    /* MASTER_USER sync is best-effort */
  }
}

function mergeMasterUsers(
  existingUsers: PublicDtoUser[],
  masterRows: SheetRowRecord[]
): PublicDtoUser[] {
  if (masterRows.length === 0) return existingUsers;
  const knownNiks = new Set(existingUsers.map((u) => u.nik.trim()));
  const merged = [...existingUsers];
  for (const r of masterRows) {
    const nik = (r.data.nik ?? "").trim();
    if (!nik || knownNiks.has(nik)) continue;
    knownNiks.add(nik);
    merged.push({
      nik,
      name: (r.data.name ?? "").trim().toUpperCase(),
      full_name: (r.data.full_name ?? "").trim(),
      focus: (r.data.focus ?? "").trim(),
      role: normalizeRole(r.data.role ?? ""),
      is_active: toBool(r.data.is_active || "true"),
      created_at: (r.data.created_at ?? "").trim(),
    });
  }
  return merged;
}

function mapTicket(r: Record<string, string>): Ticket {
  return {
    ticket_id: r.ticket_id ?? "",
    source_type: r.source_type === "INTERNAL_TASK" ? "INTERNAL_TASK" : "UNIT_REQUEST",
    period_month: r.period_month ?? "",
    work_scope: r.work_scope ?? "",
    unit: r.unit ?? "",
    work_type: r.work_type ?? "VISUALISASI",
    title: r.title ?? "",
    description: r.description ?? "",
    pillar: r.pillar ?? "",
    platform: r.platform ?? "",
    analytics_type: r.analytics_type ?? "",
    query_doc_url: r.query_doc_url ?? "",
    deliverable_url: r.deliverable_url ?? "",
    requester_name: r.requester_name ?? "",
    requester_wa: r.requester_wa ?? "",
    executor_nik: r.executor_nik ?? "",
    date_str: r.date_str ?? "",
    status: (r.status as TicketStatus) || "SUBMITTED",
    uat_token: r.uat_token ?? "",
    revision_count: toNum(r.revision_count, 0),
    current_uat_cycle: toNum(r.current_uat_cycle, 0),
    created_at: r.created_at ?? r.updated_at ?? "",
    updated_at: r.updated_at ?? "",
    version: toNum(r.version, 1),
    form_type: r.form_type ?? "",
    form_payload: r.form_payload_json ? safeJsonParse(r.form_payload_json) : undefined,
    attachment_url: r.attachment_url ?? "",
    attachment_name: r.attachment_name ?? "",
  };
}

function safeJsonParse(raw: string): Record<string, unknown> | undefined {
  try {
    const val = JSON.parse(raw);
    return typeof val === "object" && val !== null ? val : undefined;
  } catch {
    return undefined;
  }
}

function ticketToRecord(t: Ticket): Record<string, string> {
  return {
    ticket_id: t.ticket_id,
    source_type: t.source_type,
    period_month: t.period_month,
    work_scope: t.work_scope,
    unit: t.unit,
    work_type: t.work_type,
    title: t.title,
    description: t.description,
    pillar: t.pillar,
    platform: t.platform,
    analytics_type: t.analytics_type,
    query_doc_url: t.query_doc_url,
    deliverable_url: t.deliverable_url,
    requester_name: t.requester_name,
    requester_wa: t.requester_wa,
    executor_nik: t.executor_nik,
    date_str: t.date_str,
    status: t.status,
    uat_token: t.uat_token,
    revision_count: String(t.revision_count),
    current_uat_cycle: String(t.current_uat_cycle),
    created_at: t.created_at ?? "",
    updated_at: t.updated_at,
    version: String(t.version),
    form_type: t.form_type ?? "",
    form_payload_json: t.form_payload ? JSON.stringify(t.form_payload) : "",
    attachment_url: t.attachment_url ?? "",
    attachment_name: t.attachment_name ?? "",
  };
}

function mapRecapEntry(r: Record<string, string>): RecapEntry {
  return {
    recap_id: r.recap_id ?? "",
    source_ticket_id: r.source_ticket_id ?? "",
    period_month: r.period_month ?? "",
    work_scope: r.work_scope ?? "",
    unit: r.unit ?? "",
    work_type: r.work_type ?? "",
    title: r.title ?? "",
    description: r.description ?? "",
    pillar: r.pillar ?? "",
    platform: r.platform ?? "",
    analytics_type: r.analytics_type ?? "",
    query_doc_url: r.query_doc_url ?? "",
    deliverable_url: r.deliverable_url ?? "",
    executor_nik: r.executor_nik ?? "",
    date_str: r.date_str ?? "",
    created_at: r.created_at ?? "",
    updated_at: r.updated_at ?? "",
  };
}

function recapToRecord(e: RecapEntry): Record<string, string> {
  return {
    recap_id: e.recap_id,
    source_ticket_id: e.source_ticket_id ?? "",
    period_month: e.period_month,
    work_scope: e.work_scope,
    unit: e.unit,
    work_type: e.work_type,
    title: e.title,
    description: e.description,
    pillar: e.pillar,
    platform: e.platform,
    analytics_type: e.analytics_type,
    query_doc_url: e.query_doc_url,
    deliverable_url: e.deliverable_url,
    executor_nik: e.executor_nik,
    date_str: e.date_str,
    created_at: e.created_at,
    updated_at: e.updated_at,
  };
}

function mapNotification(r: Record<string, string>): NotificationItem {
  const rawType = (r.type ?? "").trim();
  const type: NotificationType =
    rawType === "PIC_ASSIGNED" ||
    rawType === "UAT_REVISION" ||
    rawType === "UAT_APPROVED" ||
    rawType === "TICKET_ON_HOLD" ||
    rawType === "TICKET_REJECTED"
      ? rawType
      : "NEW_REQUEST";
  return {
    notif_id: r.notif_id ?? "",
    type,
    ticket_id: r.ticket_id ?? "",
    recipient_nik: r.recipient_nik ?? "ALL",
    actor_name: r.actor_name ?? "",
    title: r.title ?? "",
    message: r.message ?? "",
    read_by_niks: r.read_by_niks ?? "",
    created_at: r.created_at ?? "",
  };
}

function notificationToRecord(n: NotificationItem): Record<string, string> {
  return {
    notif_id: n.notif_id,
    type: n.type,
    ticket_id: n.ticket_id,
    recipient_nik: n.recipient_nik,
    actor_name: n.actor_name,
    title: n.title,
    message: n.message,
    read_by_niks: n.read_by_niks,
    created_at: n.created_at,
  };
}

function mapWorkTask(r: Record<string, string>): WorkTask {
  return {
    task_id: r.task_id ?? "",
    ticket_id: r.ticket_id ?? "",
    title: r.title ?? "",
    is_done: toBool(r.is_done),
    created_by_nik: r.created_by_nik ?? "",
    created_at: r.created_at ?? "",
  };
}

function mapUatItem(r: Record<string, string>): UatItem {
  return {
    item_id: r.item_id ?? "",
    ticket_id: r.ticket_id ?? "",
    uat_cycle: toNum(r.uat_cycle, 1),
    order_no: toNum(r.order_no, 1),
    criterion: r.criterion ?? "",
    status: (r.status as UatItemStatus) || "PENDING",
    reviewer_note: r.reviewer_note ?? "",
    checked_at: r.checked_at ?? "",
  };
}

function mapLog(r: Record<string, string>): TicketLog {
  return {
    log_id: r.log_id ?? "",
    ticket_id: r.ticket_id ?? "",
    actor_name: r.actor_name ?? "",
    action: r.action ?? "",
    from_status: r.from_status ?? "",
    to_status: r.to_status ?? "",
    note: r.note ?? "",
    created_at: r.created_at ?? "",
  };
}

export class GoogleSheetsRepository implements DataRepository {
  async listUsers(): Promise<PublicDtoUser[]> {
    const [{ rows }, { rows: masterRows }] = await Promise.all([
      readTabRows("users"),
      readTabRowsOptional("MASTER_USER"),
    ]);
    const base = rows.map((r) => stripPassword(mapUser(r.data)));
    const merged = mergeMasterUsers(base, masterRows);
    return merged.filter((u) => u.is_active);
  }

  async findUserByNik(nik: string): Promise<DtoUser | null> {
    const targetNik = nik.trim();
    const { rows } = await readTabRows("users");
    const match = rows
      .map((r) => mapUser(r.data))
      .find((u) => u.nik.trim() === targetNik && u.is_active);
    if (match) return match;

    const { rows: masterRows } = await readTabRowsOptional("MASTER_USER");
    const masterRow = masterRows.find(
      (r) => (r.data.nik ?? "").trim() === targetNik && toBool(r.data.is_active || "true")
    );
    if (!masterRow) return null;

    const password_hash = await bcrypt.hash("dto123", 10);
    const provisioned: DtoUser = {
      nik: targetNik,
      name: (masterRow.data.name ?? "").trim().toUpperCase(),
      full_name: (masterRow.data.full_name ?? "").trim(),
      focus: (masterRow.data.focus ?? "").trim(),
      role: normalizeRole(masterRow.data.role ?? ""),
      password_hash,
      is_active: true,
      created_at: (masterRow.data.created_at ?? "").trim() || new Date().toISOString(),
    };
    await this.createUser(provisioned);
    return provisioned;
  }

  async createUser(user: DtoUser): Promise<PublicDtoUser> {
    const { headers, rows } = await readTabRows("users");
    const existing = rows.find((r) => r.data.nik === user.nik);
    const rec: Record<string, string> = {
      nik: user.nik,
      name: user.name,
      full_name: user.full_name,
      focus: user.focus,
      role: user.role,
      password_hash: user.password_hash,
      is_active: String(user.is_active),
      created_at: user.created_at,
    };
    if (existing) {
      await updateTabRow("users", existing.rowNumber, headers, rec);
    } else {
      await appendTabRow("users", rec);
    }
    const pub = stripPassword(user);
    await syncMasterUserUpsert(pub);
    return pub;
  }

  async listAllUsers(): Promise<PublicDtoUser[]> {
    const [{ rows }, { rows: masterRows }] = await Promise.all([
      readTabRows("users"),
      readTabRowsOptional("MASTER_USER"),
    ]);
    const base = rows.map((r) => stripPassword(mapUser(r.data)));
    return mergeMasterUsers(base, masterRows);
  }

  async updateUser(nik: string, patch: UpdateUserInput): Promise<PublicDtoUser | null> {
    const { headers, rows } = await readTabRows("users");
    const row = rows.find((r) => r.data.nik === nik);
    if (!row) return null;
    const cur = mapUser(row.data);
    const next: DtoUser = {
      ...cur,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim().toUpperCase() : cur.name,
      full_name: patch.full_name !== undefined ? patch.full_name.trim() : cur.full_name,
      focus: patch.focus !== undefined ? patch.focus.trim() : cur.focus,
    };
    await updateTabRow("users", row.rowNumber, headers, {
      nik: next.nik,
      name: next.name,
      full_name: next.full_name,
      focus: next.focus,
      role: next.role,
      password_hash: next.password_hash,
      is_active: String(next.is_active),
      created_at: next.created_at,
      avatar_url: next.avatar_url ?? "",
    });
    const pub = stripPassword(next);
    await syncMasterUserUpsert(pub);
    return pub;
  }

  async deleteUser(nik: string): Promise<boolean> {
    const { rows } = await readTabRows("users");
    const row = rows.find((r) => r.data.nik === nik);
    if (!row) return false;
    await deleteTabRow("users", row.rowNumber);
    await syncMasterUserDelete(nik);
    return true;
  }

  async listTickets(): Promise<TicketSummary[]> {
    const {
      tickets: { rows: ticketRows },
      work_tasks: { rows: taskRows },
      uat_items: { rows: uatRows },
    } = await readMultipleTabs(["tickets", "work_tasks", "uat_items"]);

    const tickets = ticketRows.map((r) => mapTicket(r.data)).reverse();
    const tasks = taskRows.map((r) => mapWorkTask(r.data));
    const uatItems = uatRows.map((r) => mapUatItem(r.data));

    return tickets.map((t) => {
      const tTasks = tasks.filter((w) => w.ticket_id === t.ticket_id);
      const tUat = uatItems.filter(
        (u) => u.ticket_id === t.ticket_id && u.uat_cycle === t.current_uat_cycle
      );
      return {
        ...t,
        work_task_total: tTasks.length,
        work_task_done: tTasks.filter((w) => w.is_done).length,
        uat_total: tUat.length,
        uat_pass: tUat.filter((u) => u.status === "PASS").length,
        uat_fail: tUat.filter((u) => u.status === "FAIL").length,
      };
    });
  }

  async getTicketDetail(ticketId: string): Promise<TicketDetail | null> {
    const {
      tickets: { rows: ticketRows },
      work_tasks: { rows: taskRows },
      uat_items: { rows: uatRows },
      ticket_logs: { rows: logRows },
    } = await readMultipleTabs(["tickets", "work_tasks", "uat_items", "ticket_logs"]);

    const found = ticketRows.find((r) => r.data.ticket_id === ticketId);
    if (!found) return null;

    return {
      ticket: mapTicket(found.data),
      workTasks: taskRows.map((r) => mapWorkTask(r.data)).filter((w) => w.ticket_id === ticketId),
      uatItems: uatRows
        .map((r) => mapUatItem(r.data))
        .filter((u) => u.ticket_id === ticketId)
        .sort((a, b) => a.uat_cycle - b.uat_cycle || a.order_no - b.order_no),
      logs: logRows
        .map((r) => mapLog(r.data))
        .filter((l) => l.ticket_id === ticketId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    };
  }

  async createTicket(input: CreateTicketInput): Promise<Ticket> {
    const {
      tickets: { rows },
      ticket_logs: { rows: logRows },
    } = await readMultipleTabs(["tickets", "ticket_logs"]);
    const prefix = input.source_type === "INTERNAL_TASK" ? "DTO" : "REQ";
    let maxNum = 0;
    for (const r of [...rows, ...logRows]) {
      const id = r.data.ticket_id ?? "";
      if (id.startsWith(`${prefix}-`)) {
        const n = Number.parseInt(id.slice(prefix.length + 1), 10);
        if (Number.isFinite(n) && n > maxNum) maxNum = n;
      }
    }
    const ticketId = `${prefix}-${String(maxNum + 1).padStart(3, "0")}`;
    const now = new Date().toISOString();

    const ticket: Ticket = {
      ticket_id: ticketId,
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

    await appendTabRow("tickets", ticketToRecord(ticket));
    const defaultTasks = await getMasterWorkTasksByFormType(ticket.form_type);
    for (const taskTitle of defaultTasks) {
      await appendTabRow("work_tasks", {
        task_id: `WT-${crypto.randomBytes(4).toString("hex")}`,
        ticket_id: ticket.ticket_id,
        title: taskTitle,
        is_done: "false",
        created_by_nik: ticket.executor_nik || "SYSTEM",
        created_at: now,
      });
    }
    return ticket;
  }

  async updateTicket(
    ticketId: string,
    patch: UpdateTicketInput,
    expectedVersion?: number
  ): Promise<Ticket> {
    const { headers, rows } = await readTabRows("tickets");
    const row = rows.find((r) => r.data.ticket_id === ticketId);
    if (!row) throw new Error(`Tiket ${ticketId} tidak ditemukan.`);

    const current = mapTicket(row.data);
    if (expectedVersion !== undefined && current.version !== expectedVersion) {
      throw new ConflictError();
    }

    const updated: Ticket = {
      ...current,
      ...patch,
      updated_at: new Date().toISOString(),
      version: current.version + 1,
    };

    await updateTabRow("tickets", row.rowNumber, headers, ticketToRecord(updated));
    return updated;
  }

  async deleteTicket(ticketId: string): Promise<boolean> {
    const { rows } = await readTabRows("tickets");
    const row = rows.find((r) => r.data.ticket_id === ticketId);
    if (!row) return false;

    await deleteTabRow("tickets", row.rowNumber);

    // Clean up child rows in descending rowNumber order so indices don't shift
    const [{ work_tasks, uat_items }, notifications] = await Promise.all([
      readMultipleTabs(["work_tasks", "uat_items"]),
      readTabRowsOptional("notifications"),
    ]);

    const childDeletes: Array<{ tab: "work_tasks" | "uat_items" | "notifications"; rows: number[] }> = [
      {
        tab: "work_tasks",
        rows: work_tasks.rows
          .filter((r) => r.data.ticket_id === ticketId)
          .map((r) => r.rowNumber)
          .sort((a, b) => b - a),
      },
      {
        tab: "uat_items",
        rows: uat_items.rows
          .filter((r) => r.data.ticket_id === ticketId)
          .map((r) => r.rowNumber)
          .sort((a, b) => b - a),
      },
      {
        tab: "notifications",
        rows: notifications.rows
          .filter((r) => r.data.ticket_id === ticketId)
          .map((r) => r.rowNumber)
          .sort((a, b) => b - a),
      },
    ];

    for (const group of childDeletes) {
      for (const rowNum of group.rows) {
        await deleteTabRow(group.tab, rowNum);
      }
    }

    return true;
  }

  async addWorkTask(ticketId: string, title: string, createdByNik: string): Promise<WorkTask> {
    const task: WorkTask = {
      task_id: `WT-${crypto.randomBytes(4).toString("hex")}`,
      ticket_id: ticketId,
      title: title.trim(),
      is_done: false,
      created_by_nik: createdByNik,
      created_at: new Date().toISOString(),
    };
    await appendTabRow("work_tasks", {
      task_id: task.task_id,
      ticket_id: task.ticket_id,
      title: task.title,
      is_done: String(task.is_done),
      created_by_nik: task.created_by_nik,
      created_at: task.created_at,
    });
    return task;
  }

  async toggleWorkTask(ticketId: string, taskId: string): Promise<WorkTask | null> {
    const { headers, rows } = await readTabRows("work_tasks");
    const row = rows.find((r) => r.data.ticket_id === ticketId && r.data.task_id === taskId);
    if (!row) return null;
    const task = mapWorkTask(row.data);
    task.is_done = !task.is_done;
    await updateTabRow("work_tasks", row.rowNumber, headers, {
      ...row.data,
      is_done: String(task.is_done),
    });
    return task;
  }

  async updateWorkTaskTitle(
    ticketId: string,
    taskId: string,
    title: string
  ): Promise<WorkTask | null> {
    const { headers, rows } = await readTabRows("work_tasks");
    const row = rows.find((r) => r.data.ticket_id === ticketId && r.data.task_id === taskId);
    if (!row) return null;
    const task = mapWorkTask(row.data);
    task.title = title.trim();
    await updateTabRow("work_tasks", row.rowNumber, headers, {
      ...row.data,
      title: task.title,
    });
    return task;
  }

  async deleteWorkTask(ticketId: string, taskId: string): Promise<boolean> {
    const { rows } = await readTabRows("work_tasks");
    const row = rows.find((r) => r.data.ticket_id === ticketId && r.data.task_id === taskId);
    if (!row) return false;
    await deleteTabRow("work_tasks", row.rowNumber);
    return true;
  }

  async replaceCycleUatItems(
    ticketId: string,
    cycle: number,
    criteria: string[]
  ): Promise<UatItem[]> {
    const created: UatItem[] = [];
    for (let i = 0; i < criteria.length; i++) {
      const item: UatItem = {
        item_id: `UAT-${crypto.randomBytes(4).toString("hex")}`,
        ticket_id: ticketId,
        uat_cycle: cycle,
        order_no: i + 1,
        criterion: criteria[i].trim(),
        status: "PASS",
        reviewer_note: "",
        checked_at: "",
      };
      await appendTabRow("uat_items", {
        item_id: item.item_id,
        ticket_id: item.ticket_id,
        uat_cycle: String(item.uat_cycle),
        order_no: String(item.order_no),
        criterion: item.criterion,
        status: item.status,
        reviewer_note: item.reviewer_note,
        checked_at: item.checked_at,
      });
      created.push(item);
    }
    return created;
  }

  async updateUatItem(
    ticketId: string,
    itemId: string,
    status: UatItemStatus,
    reviewerNote: string
  ): Promise<UatItem | null> {
    const { headers, rows } = await readTabRows("uat_items");
    const row = rows.find((r) => r.data.ticket_id === ticketId && r.data.item_id === itemId);
    if (!row) return null;
    const item = mapUatItem(row.data);
    item.status = status;
    item.reviewer_note = reviewerNote.trim();
    item.checked_at = new Date().toISOString();

    await updateTabRow("uat_items", row.rowNumber, headers, {
      ...row.data,
      status: item.status,
      reviewer_note: item.reviewer_note,
      checked_at: item.checked_at,
    });
    return item;
  }

  async appendLog(entry: Omit<TicketLog, "log_id" | "created_at">): Promise<TicketLog> {
    const log: TicketLog = {
      ...entry,
      log_id: `LOG-${crypto.randomBytes(4).toString("hex")}`,
      created_at: new Date().toISOString(),
    };
    await appendTabRow("ticket_logs", {
      log_id: log.log_id,
      ticket_id: log.ticket_id,
      actor_name: log.actor_name,
      action: log.action,
      from_status: log.from_status,
      to_status: log.to_status,
      note: log.note,
      created_at: log.created_at,
    });
    return log;
  }

  async listRecapEntries(): Promise<RecapEntry[]> {
    try {
      const { rows } = await readTabRows("recap_entries");
      return rows
        .map((r) => mapRecapEntry(r.data))
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    } catch {
      return [];
    }
  }

  async createRecapEntry(input: CreateRecapInput): Promise<RecapEntry> {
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
    await appendTabRow("recap_entries", recapToRecord(entry));
    return entry;
  }

  async updateRecapEntry(
    recapId: string,
    patch: UpdateRecapInput
  ): Promise<RecapEntry | null> {
    const { headers, rows } = await readTabRows("recap_entries");
    const row = rows.find((r) => r.data.recap_id === recapId);
    if (!row) return null;
    const cur = mapRecapEntry(row.data);
    const next: RecapEntry = {
      ...cur,
      ...patch,
      unit: patch.unit !== undefined ? patch.unit.trim().toUpperCase() : cur.unit,
      work_type:
        patch.work_type !== undefined ? patch.work_type.trim().toUpperCase() : cur.work_type,
      title: patch.title !== undefined ? patch.title.trim().toUpperCase() : cur.title,
      updated_at: new Date().toISOString(),
    };
    await updateTabRow("recap_entries", row.rowNumber, headers, recapToRecord(next));
    return next;
  }

  async deleteRecapEntry(recapId: string): Promise<boolean> {
    const { rows } = await readTabRows("recap_entries");
    const row = rows.find((r) => r.data.recap_id === recapId);
    if (!row) return false;
    await deleteTabRow("recap_entries", row.rowNumber);
    return true;
  }

  async listNotificationsForUser(
    nik: string,
    limit = 30
  ): Promise<{ notifications: UserNotification[]; unread_count: number }> {
    const { rows } = await readTabRowsOptional("notifications");
    const items = rows.map((r) => mapNotification(r.data));
    return toUserNotifications(items, nik, limit);
  }

  async createNotification(input: CreateNotificationInput): Promise<NotificationItem> {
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
    const record = notificationToRecord(item);
    try {
      await appendTabRow("notifications", record);
    } catch {
      await ensureSpreadsheetSchema();
      await appendTabRow("notifications", record);
    }
    return item;
  }

  async markNotificationsRead(nik: string, notifIds?: string[]): Promise<number> {
    const userNik = nik.trim();
    if (!userNik) return 0;

    const { headers, rows } = await readTabRowsOptional("notifications");
    if (headers.length === 0) return 0;

    const targetIds = notifIds && notifIds.length > 0 ? new Set(notifIds) : null;
    let updatedCount = 0;

    for (const row of rows) {
      const item = mapNotification(row.data);
      if (!isNotificationForUser(item, userNik)) continue;
      if (targetIds && !targetIds.has(item.notif_id)) continue;
      if (parseReadByNiks(item.read_by_niks).includes(userNik)) continue;

      const next: NotificationItem = {
        ...item,
        read_by_niks: addReadByNik(item.read_by_niks, userNik),
      };
      await updateTabRow("notifications", row.rowNumber, headers, notificationToRecord(next));
      updatedCount += 1;
    }

    return updatedCount;
  }

  async deleteNotifications(nik: string, notifIds?: string[]): Promise<number> {
    const userNik = nik.trim();
    if (!userNik) return 0;

    const { headers, rows } = await readTabRowsOptional("notifications");
    if (headers.length === 0) return 0;

    const targetIds = notifIds && notifIds.length > 0 ? new Set(notifIds) : null;
    const toDelete: number[] = [];

    for (const row of rows) {
      const item = mapNotification(row.data);
      if (!isNotificationForUser(item, userNik)) continue;
      if (targetIds && !targetIds.has(item.notif_id)) continue;
      toDelete.push(row.rowNumber);
    }

    toDelete.sort((a, b) => b - a);
    for (const rowNumber of toDelete) {
      await deleteTabRow("notifications", rowNumber);
    }

    return toDelete.length;
  }
}
