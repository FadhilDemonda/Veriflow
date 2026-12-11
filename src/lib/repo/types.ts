import type {
  DtoUser,
  NotificationItem,
  NotificationType,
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

export interface CreateTicketInput {
  source_type: Ticket["source_type"];
  unit: string;
  work_type: string;
  title: string;
  description: string;
  requester_name: string;
  requester_wa: string;
  period_month?: string;
  work_scope?: string;
  pillar?: string;
  platform?: string;
  analytics_type?: string;
  query_doc_url?: string;
  deliverable_url?: string;
  executor_nik?: string;
  date_str?: string;
  status?: Ticket["status"];
  form_type?: string;
  form_payload?: Record<string, unknown>;
  attachment_url?: string;
  attachment_name?: string;
}

export interface CreateRecapInput {
  source_ticket_id?: string;
  period_month: string;
  work_scope: string;
  unit: string;
  work_type: string;
  title: string;
  description: string;
  pillar: string;
  platform: string;
  analytics_type: string;
  query_doc_url: string;
  deliverable_url: string;
  executor_nik: string;
  date_str: string;
}

export type UpdateRecapInput = Partial<CreateRecapInput>;

export interface CreateNotificationInput {
  type: NotificationType;
  ticket_id: string;
  recipient_nik: string;
  actor_name: string;
  title: string;
  message: string;
}

export interface UpdateTicketInput {
  period_month?: string;
  work_scope?: string;
  unit?: string;
  work_type?: string;
  title?: string;
  description?: string;
  pillar?: string;
  platform?: string;
  analytics_type?: string;
  query_doc_url?: string;
  deliverable_url?: string;
  executor_nik?: string;
  date_str?: string;
  status?: Ticket["status"];
  revision_count?: number;
  current_uat_cycle?: number;
  requester_name?: string;
  requester_wa?: string;
  form_type?: string;
  form_payload?: Record<string, unknown>;
  attachment_url?: string;
  attachment_name?: string;
}

export interface UpdateUserInput {
  name?: string;
  full_name?: string;
  focus?: string;
  role?: DtoUser["role"];
  password_hash?: string;
  is_active?: boolean;
}

export interface DataRepository {
  listUsers(): Promise<PublicDtoUser[]>;
  listAllUsers(): Promise<PublicDtoUser[]>;
  findUserByNik(nik: string): Promise<DtoUser | null>;
  createUser(user: DtoUser): Promise<PublicDtoUser>;
  updateUser(nik: string, patch: UpdateUserInput): Promise<PublicDtoUser | null>;
  deleteUser(nik: string): Promise<boolean>;

  listTickets(): Promise<TicketSummary[]>;
  getTicketDetail(ticketId: string): Promise<TicketDetail | null>;
  createTicket(input: CreateTicketInput): Promise<Ticket>;
  updateTicket(
    ticketId: string,
    patch: UpdateTicketInput,
    expectedVersion?: number
  ): Promise<Ticket>;
  deleteTicket(ticketId: string): Promise<boolean>;

  addWorkTask(ticketId: string, title: string, createdByNik: string): Promise<WorkTask>;
  toggleWorkTask(ticketId: string, taskId: string): Promise<WorkTask | null>;
  updateWorkTaskTitle(ticketId: string, taskId: string, title: string): Promise<WorkTask | null>;
  deleteWorkTask(ticketId: string, taskId: string): Promise<boolean>;

  replaceCycleUatItems(
    ticketId: string,
    cycle: number,
    criteria: string[]
  ): Promise<UatItem[]>;
  updateUatItem(
    ticketId: string,
    itemId: string,
    status: UatItemStatus,
    reviewerNote: string
  ): Promise<UatItem | null>;

  appendLog(entry: Omit<TicketLog, "log_id" | "created_at">): Promise<TicketLog>;

  listRecapEntries(): Promise<RecapEntry[]>;
  createRecapEntry(input: CreateRecapInput): Promise<RecapEntry>;
  updateRecapEntry(recapId: string, patch: UpdateRecapInput): Promise<RecapEntry | null>;
  deleteRecapEntry(recapId: string): Promise<boolean>;

  listNotificationsForUser(
    nik: string,
    limit?: number
  ): Promise<{ notifications: UserNotification[]; unread_count: number }>;
  createNotification(input: CreateNotificationInput): Promise<NotificationItem>;
  markNotificationsRead(nik: string, notifIds?: string[]): Promise<number>;
  deleteNotifications(nik: string, notifIds?: string[]): Promise<number>;
}

export class ConflictError extends Error {
  constructor(message = "Data tiket sudah diperbarui oleh pengguna lain. Muat ulang halaman.") {
    super(message);
    this.name = "ConflictError";
  }
}
