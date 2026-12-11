import type { NotificationItem, UserNotification } from "@/types/domain";

export function parseReadByNiks(raw: string): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  for (const part of raw.split(",")) {
    const nik = part.trim();
    if (nik) seen.add(nik);
  }
  return Array.from(seen);
}

export function addReadByNik(raw: string, nik: string): string {
  const cleanNik = nik.trim();
  const list = parseReadByNiks(raw);
  if (cleanNik && !list.includes(cleanNik)) {
    list.push(cleanNik);
  }
  return list.join(",");
}

export function isNotificationForUser(
  item: Pick<NotificationItem, "recipient_nik">,
  nik: string
): boolean {
  const target = item.recipient_nik.trim();
  const userNik = nik.trim();
  if (!userNik) return false;
  return target === "ALL" || target === userNik;
}

export function shouldNotifyPicAssignment(
  prevNik: string,
  nextNik: string,
  actorNik: string
): boolean {
  const next = nextNik.trim();
  const prev = prevNik.trim();
  const actor = actorNik.trim();
  return next.length > 0 && next !== prev && next !== actor;
}

export function toUserNotifications(
  items: NotificationItem[],
  nik: string,
  limit = 30
): { notifications: UserNotification[]; unread_count: number } {
  const userNik = nik.trim();
  const relevant = items
    .filter((item) => isNotificationForUser(item, userNik))
    .sort((a, b) => {
      const ta = Date.parse(a.created_at);
      const tb = Date.parse(b.created_at);
      if (!Number.isFinite(ta) && !Number.isFinite(tb)) return 0;
      if (!Number.isFinite(ta)) return 1;
      if (!Number.isFinite(tb)) return -1;
      return tb - ta;
    });

  let unreadCount = 0;
  const mapped: UserNotification[] = [];

  for (const item of relevant) {
    const isRead = parseReadByNiks(item.read_by_niks).includes(userNik);
    if (!isRead) unreadCount += 1;
    if (mapped.length < limit) {
      mapped.push({
        notif_id: item.notif_id,
        type: item.type,
        ticket_id: item.ticket_id,
        actor_name: item.actor_name,
        title: item.title,
        message: item.message,
        is_read: isRead,
        created_at: item.created_at,
      });
    }
  }

  return { notifications: mapped, unread_count: unreadCount };
}
