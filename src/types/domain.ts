export type TicketStatus =
  | "SUBMITTED"
  | "IN_PROGRESS"
  | "REVISION"
  | "UAT_REVIEW"
  | "DONE"
  | "ON_HOLD"
  | "REJECTED";

export type TaskCategory = "SPRINT" | "PROJEK";

export type SourceType = "UNIT_REQUEST" | "INTERNAL_TASK";

export type WorkType = "VISUALISASI" | "APLIKASI";

export type UatItemStatus = "PENDING" | "PASS" | "FAIL";

export type UserRole = "EXECUTOR" | "KOORDINATOR" | "MANAJER" | "ADMIN";

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  EXECUTOR: "Staff",
  KOORDINATOR: "Koordinator",
  MANAJER: "Manajer",
  ADMIN: "Admin",
};

export function isAdminRole(role: UserRole): boolean {
  return role === "ADMIN" || role === "KOORDINATOR" || role === "MANAJER";
}

export interface DtoUser {
  nik: string;
  name: string;
  full_name: string;
  focus: string;
  role: UserRole;
  password_hash: string;
  is_active: boolean;
  created_at: string;
  avatar_url?: string;
}

export type PublicDtoUser = Omit<DtoUser, "password_hash">;

export interface Ticket {
  ticket_id: string;
  source_type: SourceType;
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
  requester_name: string;
  requester_wa: string;
  executor_nik: string;
  date_str: string;
  status: TicketStatus;
  uat_token: string;
  revision_count: number;
  current_uat_cycle: number;
  created_at?: string;
  updated_at: string;
  version: number;
  form_type?: string;
  form_payload?: Record<string, unknown>;
  attachment_url?: string;
  attachment_name?: string;
}

export interface RecapEntry {
  recap_id: string;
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
  created_at: string;
  updated_at: string;
}

export interface WorkTask {
  task_id: string;
  ticket_id: string;
  title: string;
  is_done: boolean;
  created_by_nik: string;
  created_at: string;
}

export interface UatItem {
  item_id: string;
  ticket_id: string;
  uat_cycle: number;
  order_no: number;
  criterion: string;
  status: UatItemStatus;
  reviewer_note: string;
  checked_at: string;
}

export interface TicketLog {
  log_id: string;
  ticket_id: string;
  actor_name: string;
  action: string;
  from_status: string;
  to_status: string;
  note: string;
  created_at: string;
}

export interface TicketSummary extends Ticket {
  work_task_total: number;
  work_task_done: number;
  uat_total: number;
  uat_pass: number;
  uat_fail: number;
}

export interface TicketDetail {
  ticket: Ticket;
  workTasks: WorkTask[];
  uatItems: UatItem[];
  logs: TicketLog[];
}

export type NotificationType =
  | "NEW_REQUEST"
  | "PIC_ASSIGNED"
  | "UAT_REVISION"
  | "UAT_APPROVED"
  | "TICKET_ON_HOLD"
  | "TICKET_REJECTED";

export interface NotificationItem {
  notif_id: string;
  type: NotificationType;
  ticket_id: string;
  recipient_nik: string; // "ALL" or specific NIK
  actor_name: string;
  title: string;
  message: string;
  read_by_niks: string; // comma-separated NIKs
  created_at: string;
}

export interface UserNotification {
  notif_id: string;
  type: NotificationType;
  ticket_id: string;
  actor_name: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}
