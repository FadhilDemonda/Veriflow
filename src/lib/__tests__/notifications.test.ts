import { describe, expect, it } from "vitest";
import {
  addReadByNik,
  isNotificationForUser,
  parseReadByNiks,
  shouldNotifyPicAssignment,
  toUserNotifications,
} from "../notifications";
import type { NotificationItem } from "@/types/domain";

function makeNotif(
  partial: Partial<NotificationItem> & Pick<NotificationItem, "notif_id" | "created_at">
): NotificationItem {
  return {
    notif_id: partial.notif_id,
    type: partial.type ?? "NEW_REQUEST",
    ticket_id: partial.ticket_id ?? "1001",
    recipient_nik: partial.recipient_nik ?? "ALL",
    actor_name: partial.actor_name ?? "dr. Rina",
    title: partial.title ?? "Request Unit Baru",
    message: partial.message ?? "Pesan test",
    read_by_niks: partial.read_by_niks ?? "",
    created_at: partial.created_at,
  };
}

describe("parseReadByNiks & addReadByNik", () => {
  it("parses, trims, and deduplicates NIKs", () => {
    expect(parseReadByNiks("")).toEqual([]);
    expect(parseReadByNiks(" 10884 , 10912, 10884 , ")).toEqual(["10884", "10912"]);
  });

  it("adds a NIK without duplicating existing entries", () => {
    expect(addReadByNik("", "10884")).toBe("10884");
    expect(addReadByNik("10884,10912", "10884")).toBe("10884,10912");
    expect(addReadByNik("10884", "10945")).toBe("10884,10945");
  });
});

describe("shouldNotifyPicAssignment", () => {
  it("returns false for empty, unchanged, or self-assignment", () => {
    expect(shouldNotifyPicAssignment("", "", "10884")).toBe(false);
    expect(shouldNotifyPicAssignment("10912", "10912", "10884")).toBe(false);
    expect(shouldNotifyPicAssignment("", "10884", "10884")).toBe(false);
    expect(shouldNotifyPicAssignment("10912", "10884", "10884")).toBe(false);
  });

  it("returns true when assigning or reassigning to another user", () => {
    expect(shouldNotifyPicAssignment("", "10912", "10884")).toBe(true);
    expect(shouldNotifyPicAssignment("10945", "10912", "10884")).toBe(true);
  });
});

describe("isNotificationForUser & toUserNotifications", () => {
  it("shows all notifications globally, sorts newest first, counts unread per user, and respects limit", () => {
    const items: NotificationItem[] = [
      makeNotif({
        notif_id: "N1",
        recipient_nik: "ALL",
        read_by_niks: "10884",
        created_at: "2026-12-10T01:00:00.000Z",
      }),
      makeNotif({
        notif_id: "N2",
        type: "PIC_ASSIGNED",
        recipient_nik: "10912",
        read_by_niks: "",
        created_at: "2026-12-10T02:00:00.000Z",
      }),
      makeNotif({
        notif_id: "N3",
        type: "PIC_ASSIGNED",
        recipient_nik: "10884",
        read_by_niks: "",
        created_at: "2026-12-10T03:00:00.000Z",
      }),
      makeNotif({
        notif_id: "N4",
        type: "UAT_APPROVED",
        recipient_nik: "10884",
        read_by_niks: "",
        created_at: "2026-12-10T04:00:00.000Z",
      }),
    ];

    expect(isNotificationForUser(items[1], "10884")).toBe(true);
    expect(isNotificationForUser(items[0], "")).toBe(false);

    const res = toUserNotifications(items, "10884", 2);
    expect(res.unread_count).toBe(3);
    expect(res.notifications.map((n) => [n.notif_id, n.is_read])).toEqual([
      ["N4", false],
      ["N3", false],
    ]);
  });
});
