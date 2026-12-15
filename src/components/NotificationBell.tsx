"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Inbox,
  PauseCircle,
  RotateCcw,
  Trash2,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import type { NotificationType, UserNotification } from "@/types/domain";

const FAVICON_SVG_INNER = `<rect width="64" height="64" rx="13" fill="#0a1931"/><g transform="translate(4 13) scale(.875)"><path fill="#f6fafd" d="M6 4h38L27 25l-6-6q-1-1-2 0l-5 5 11 11q2 2 4 0l22-25 12-1v6a7 7 0 0 0 0 14v7a5 5 0 0 1-5 5H6a5 5 0 0 1-5-5v-7a7 7 0 0 0 0-14V9a5 5 0 0 1 5-5Z"/><path fill="#9bd4ff" d="M50 2h10a3 3 0 0 1 3 3v2L46 9q-2 0-1-2l3-4q1-1 2-1Z"/></g>`;

const BASE_FAVICON_SVG = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">${FAVICON_SVG_INNER}</svg>`
)}`;

const BADGE_FAVICON_SVG = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">${FAVICON_SVG_INNER}<circle cx="50" cy="14" r="12" fill="#ef4444" stroke="#ffffff" stroke-width="3"/></svg>`
)}`;

function applyTabNotificationBadge(unreadCount: number) {
  const href = unreadCount > 0 ? BADGE_FAVICON_SVG : BASE_FAVICON_SVG;
  const links = document.querySelectorAll<HTMLLinkElement>(
    'link[rel="icon"], link[rel="shortcut icon"]'
  );
  if (links.length > 0) {
    links.forEach((link) => {
      link.type = "image/svg+xml";
      link.href = href;
    });
  } else {
    const link = document.createElement("link");
    link.rel = "icon";
    link.type = "image/svg+xml";
    link.href = href;
    document.head.appendChild(link);
  }

  const cleanTitle = document.title.replace(/^\(\d+\+?\)\s*/, "");
  if (unreadCount > 0) {
    const label = unreadCount > 99 ? "99+" : String(unreadCount);
    document.title = `(${label}) ${cleanTitle}`;
  } else {
    document.title = cleanTitle;
  }
}

function formatRelativeTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return "Baru saja";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} mnt lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
  }).format(new Date(ms));
}

function getTypeStyle(type: NotificationType) {
  switch (type) {
    case "NEW_REQUEST":
      return {
        Icon: Inbox,
        wrap: "bg-[var(--st-req-bg)] border-[var(--st-req-border)] text-[var(--st-req-text)]",
      };
    case "PIC_ASSIGNED":
      return {
        Icon: UserCheck,
        wrap: "bg-[var(--st-prog-bg)] border-[var(--st-prog-border)] text-[var(--st-prog-text)]",
      };
    case "UAT_REVISION":
      return {
        Icon: RotateCcw,
        wrap: "bg-[var(--st-rev-bg)] border-[var(--st-rev-border)] text-[var(--st-rev-text)]",
      };
    case "UAT_APPROVED":
      return {
        Icon: CheckCircle2,
        wrap: "bg-[var(--st-done-bg)] border-[var(--st-done-border)] text-[var(--st-done-text)]",
      };
    case "TICKET_ON_HOLD":
      return {
        Icon: PauseCircle,
        wrap: "bg-[var(--st-hold-bg)] border-[var(--st-hold-border)] text-[var(--st-hold-text)]",
      };
    case "TICKET_REJECTED":
      return {
        Icon: XCircle,
        wrap: "bg-[var(--st-rej-bg)] border-[var(--st-rej-border)] text-[var(--st-rej-text)]",
      };
  }
}

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [toastNotif, setToastNotif] = useState<UserNotification | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((item: UserNotification) => {
    setToastNotif(item);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastNotif(null);
      toastTimerRef.current = null;
    }, 6000);
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/dto/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json.notifications)) {
        const list = json.notifications as UserNotification[];
        if (!initializedRef.current) {
          for (const n of list) seenIdsRef.current.add(n.notif_id);
          initializedRef.current = true;
        } else {
          const newestUnread = list.find(
            (n) => !n.is_read && !seenIdsRef.current.has(n.notif_id)
          );
          for (const n of list) seenIdsRef.current.add(n.notif_id);
          if (newestUnread) {
            showToast(newestUnread);
          }
        }
        setNotifications(list);
      }
      if (typeof json.unread_count === "number") {
        setUnreadCount(json.unread_count);
      }
    } catch {
      // Best-effort polling
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchNotifications();

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchNotifications();
      }
    }, 15_000);

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        fetchNotifications();
      }
    }

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.clearInterval(timer);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    applyTabNotificationBadge(unreadCount);
    return () => {
      applyTabNotificationBadge(0);
    };
  }, [unreadCount]);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function handleToggle() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      fetchNotifications();
    }
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0) return;
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    try {
      await fetch("/api/dto/notifications/read", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
    } catch {
      fetchNotifications();
    }
  }

  async function handleItemClick(item: UserNotification) {
    if (!item.is_read) {
      setUnreadCount((c) => Math.max(0, c - 1));
      setNotifications((prev) =>
        prev.map((n) => (n.notif_id === item.notif_id ? { ...n, is_read: true } : n))
      );
      fetch("/api/dto/notifications/read", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notif_ids: [item.notif_id] }),
      }).catch(() => {});
    }
    setOpen(false);
    router.push(`/dto/tickets/${item.ticket_id}`);
  }

  async function handleDeleteOne(e: React.MouseEvent, item: UserNotification) {
    e.stopPropagation();
    setNotifications((prev) => prev.filter((n) => n.notif_id !== item.notif_id));
    if (!item.is_read) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    try {
      await fetch("/api/dto/notifications", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notif_ids: [item.notif_id] }),
      });
    } catch {
      fetchNotifications();
    }
  }

  async function handleDeleteAll() {
    if (notifications.length === 0) return;
    setNotifications([]);
    setUnreadCount(0);
    try {
      await fetch("/api/dto/notifications", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
    } catch {
      fetchNotifications();
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifikasi"
        aria-expanded={open}
        className="relative p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-main)] hover:border-[var(--accent)] transition-colors"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--st-rev-dot)] text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Daftar Notifikasi"
          className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl z-50 overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[var(--text-main)]">Notifikasi</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] text-[var(--st-rev-text)] text-[10px] font-bold">
                  {unreadCount} baru
                </span>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-bright)] hover:underline"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Tandai semua dibaca
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={handleDeleteAll}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--st-rev-text)] hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus semua
                </button>
              )}
            </div>
          </div>

          <div className="max-h-[min(24rem,calc(100vh-10rem))] overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {loading && notifications.length === 0 ? (
              <p className="p-4 text-xs text-[var(--text-muted)] text-center">
                Memuat notifikasi...
              </p>
            ) : notifications.length === 0 ? (
              <p className="p-6 text-xs text-[var(--text-muted)] text-center">
                Belum ada notifikasi.
              </p>
            ) : (
              notifications.map((item) => {
                const { Icon, wrap } = getTypeStyle(item.type);
                return (
                  <div
                    key={item.notif_id}
                    className={`group flex items-start gap-2 px-4 py-3 transition-colors hover:bg-[var(--bg-surface-2)] ${
                      item.is_read ? "opacity-75" : "bg-[var(--bg-surface-2)]/50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleItemClick(item)}
                      className="flex-1 min-w-0 text-left flex items-start gap-3"
                    >
                      <span
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${wrap}`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-[var(--text-main)] truncate">
                            {item.title}
                          </p>
                          {!item.is_read && (
                            <span
                              aria-label="Belum dibaca"
                              className="w-2 h-2 rounded-full bg-[var(--accent-bright)] shrink-0"
                            />
                          )}
                        </div>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2">
                          {item.message}
                        </p>
                        <p className="text-[10px] text-[var(--text-subtle)] mt-1">
                          {formatRelativeTime(item.created_at)}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus notifikasi ${item.title}`}
                      onClick={(e) => handleDeleteOne(e, item)}
                      className="p-1.5 rounded-lg text-[var(--text-subtle)] hover:text-[var(--st-rev-text)] hover:bg-[var(--st-rev-bg)] opacity-70 group-hover:opacity-100 transition shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {toastNotif &&
        typeof document !== "undefined" &&
        createPortal(
          (() => {
            const { Icon, wrap } = getTypeStyle(toastNotif.type);
            return (
              <div
                role="status"
                aria-live="polite"
                className="fixed top-4 inset-x-3 sm:inset-x-auto sm:top-5 sm:right-5 sm:w-96 z-50 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl p-3.5 flex items-start gap-3"
              >
                <button
                  type="button"
                  onClick={() => {
                    const target = toastNotif;
                    setToastNotif(null);
                    handleItemClick(target);
                  }}
                  className="flex-1 min-w-0 flex items-start gap-3 text-left"
                >
                  <span
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${wrap}`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[var(--text-main)] truncate">
                      {toastNotif.title}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2">
                      {toastNotif.message}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  aria-label="Tutup notifikasi"
                  onClick={() => setToastNotif(null)}
                  className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })(),
          document.body
        )}
    </div>
  );
}
