"use client";

import { RuangDtoLogo } from "@/components/RuangDtoLogo";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  CalendarCheck,
  ClipboardList,
  Database,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  GitBranch,
  Inbox,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  User,
  Users,
  X,
} from "lucide-react";
import type { PublicDtoUser, TicketSummary } from "@/types/domain";
import { useDialogA11y } from "@/lib/use-dialog-a11y";
import { clearDtoWorkspaceCache } from "@/lib/use-dto-workspace";
import {
  clearRecappedTicketIdsCache,
  getUnrecappedDoneTicketsForUser,
  useRecappedTicketIds,
} from "@/lib/recap-prompt";
import { NotificationBell } from "./NotificationBell";
import { ThemeToggle } from "./ThemeToggle";

interface DtoShellProps {
  user: PublicDtoUser;
  tickets: TicketSummary[];
  breadcrumb: string;
  lockViewport?: boolean;
  children: ReactNode;
}

const NAV_ITEMS = [
  { href: "/dto", label: "Hari Ini", icon: CalendarCheck, exact: true },
  { href: "/dto/verifikasi", label: "Verifikasi", icon: Inbox, exact: false },
  { href: "/dto/kanban", label: "Kanban", icon: FolderKanban, exact: false },
  { href: "/dto/workload", label: "Workload", icon: Activity, exact: false },
  { href: "/dto/recap", label: "Rekapan DTO", icon: FileSpreadsheet, exact: false },
  { href: "/dto/users", label: "Tim DTO", icon: Users, exact: false },
];

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
let lastActiveNavIndex: number | null = null;

interface SliderState {
  top: number;
  height: number;
  visible: boolean;
  animate: boolean;
  ready: boolean;
}

function SidebarNav({
  pathname,
  verifyCount,
  unrecappedCount,
  onNavigate,
}: {
  pathname: string;
  verifyCount: number;
  unrecappedCount: number;
  onNavigate: () => void;
}) {
  const activeIndex = NAV_ITEMS.findIndex((item) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href)
  );
  const navRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const prevLocalIndexRef = useRef<number | null>(null);
  const mountFromIndexRef = useRef<number | null>(lastActiveNavIndex);
  const [slider, setSlider] = useState<SliderState>({
    top: 0,
    height: 0,
    visible: false,
    animate: false,
    ready: false,
  });

  useIsomorphicLayoutEffect(() => {
    if (activeIndex === -1) {
      setSlider((prev) => ({ ...prev, visible: false, animate: false, ready: true }));
      prevLocalIndexRef.current = -1;
      lastActiveNavIndex = null;
      return;
    }

    const toEl = itemRefs.current[activeIndex];
    if (!toEl || toEl.offsetHeight === 0) return;

    const fromIndex =
      prevLocalIndexRef.current !== null ? prevLocalIndexRef.current : mountFromIndexRef.current;

    let raf1 = 0;
    let raf2 = 0;

    if (
      prevLocalIndexRef.current === null &&
      fromIndex !== null &&
      fromIndex >= 0 &&
      fromIndex !== activeIndex
    ) {
      const fromEl = itemRefs.current[fromIndex];
      if (fromEl && fromEl.offsetHeight > 0) {
        setSlider({
          top: fromEl.offsetTop,
          height: fromEl.offsetHeight,
          visible: true,
          animate: false,
          ready: true,
        });
        raf1 = requestAnimationFrame(() => {
          raf2 = requestAnimationFrame(() => {
            const target = itemRefs.current[activeIndex];
            if (!target || target.offsetHeight === 0) return;
            setSlider({
              top: target.offsetTop,
              height: target.offsetHeight,
              visible: true,
              animate: true,
              ready: true,
            });
            prevLocalIndexRef.current = activeIndex;
            lastActiveNavIndex = activeIndex;
          });
        });
      } else {
        setSlider({
          top: toEl.offsetTop,
          height: toEl.offsetHeight,
          visible: true,
          animate: false,
          ready: true,
        });
        prevLocalIndexRef.current = activeIndex;
        lastActiveNavIndex = activeIndex;
      }
    } else if (
      prevLocalIndexRef.current !== null &&
      prevLocalIndexRef.current >= 0 &&
      prevLocalIndexRef.current !== activeIndex
    ) {
      setSlider({
        top: toEl.offsetTop,
        height: toEl.offsetHeight,
        visible: true,
        animate: true,
        ready: true,
      });
      prevLocalIndexRef.current = activeIndex;
      lastActiveNavIndex = activeIndex;
    } else {
      setSlider({
        top: toEl.offsetTop,
        height: toEl.offsetHeight,
        visible: true,
        animate: false,
        ready: true,
      });
      prevLocalIndexRef.current = activeIndex;
      lastActiveNavIndex = activeIndex;
    }

    return () => {
      if (raf1) cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [activeIndex]);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl || activeIndex === -1) return;

    let isFirst = true;
    const observer = new ResizeObserver(() => {
      if (isFirst) {
        isFirst = false;
        return;
      }
      const target = itemRefs.current[activeIndex];
      if (!target || target.offsetHeight === 0) return;
      setSlider({
        top: target.offsetTop,
        height: target.offsetHeight,
        visible: true,
        animate: false,
        ready: true,
      });
    });
    observer.observe(navEl);
    return () => observer.disconnect();
  }, [activeIndex]);

  return (
    <nav ref={navRef} aria-label="Navigasi Workspace DTO" className="relative space-y-1 shrink-0">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 right-0 top-0 rounded-xl bg-[var(--sb-active-bg)] shadow-sm motion-reduce:!transition-none"
        style={{
          transform: `translate3d(0, ${slider.top}px, 0)`,
          height: `${slider.height}px`,
          opacity: slider.visible ? 1 : 0,
          transition: slider.animate
            ? "transform 320ms cubic-bezier(0.22, 1, 0.36, 1), height 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease"
            : "none",
        }}
      />
      {NAV_ITEMS.map((item, idx) => {
        const active = idx === activeIndex;
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            ref={(el) => {
              itemRefs.current[idx] = el;
            }}
            href={item.href}
            onClick={onNavigate}
            className={`relative z-10 flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
              active
                ? `text-[var(--sb-active-text)] font-semibold ${
                    !slider.ready ? "bg-[var(--sb-active-bg)] shadow-sm" : ""
                  }`
                : "text-[var(--sb-muted)] hover:text-[var(--sb-text)] hover:bg-[var(--sb-hover)]"
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="flex-1 truncate">{item.label}</span>
            {item.href === "/dto/verifikasi" && verifyCount > 0 && (
              <span
                aria-label={`${verifyCount} menunggu verifikasi`}
                className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold leading-none bg-[var(--cta-verif-bg)] text-white shrink-0"
              >
                {verifyCount}
              </span>
            )}
            {item.href === "/dto/recap" && unrecappedCount > 0 && (
              <span
                aria-label={`${unrecappedCount} tiket selesai belum direkap`}
                title="Tiket selesai milikmu yang belum masuk rekapan"
                className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold leading-none bg-[var(--sec-amber-solid)] text-[var(--sec-amber-ink)] shrink-0"
              >
                {unrecappedCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function getRequestTypeIcon(t: TicketSummary) {
  switch (t.form_type) {
    case "Permintaan Dashboard":
      return BarChart3;
    case "Permintaan Form":
      return ClipboardList;
    case "Permintaan Data":
      return Database;
    case "Alur":
      return GitBranch;
    default:
      return t.work_type === "APLIKASI" ? ClipboardList : BarChart3;
  }
}

export function DtoShell({
  user,
  tickets,
  breadcrumb,
  lockViewport = false,
  children,
}: DtoShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [shortcutQuery, setShortcutQuery] = useState("");
  const [onlyMyShortcuts, setOnlyMyShortcuts] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [maxShortcuts, setMaxShortcuts] = useState(8);
  const desktopShortcutsWrapRef = useRef<HTMLDivElement>(null);
  const mobileShortcutsWrapRef = useRef<HTMLDivElement>(null);
  const drawerRef = useDialogA11y(mobileOpen, () => setMobileOpen(false));
  const verifyCount = tickets.filter((t) => t.status === "SUBMITTED").length;
  const { recappedTicketIds, loaded: recapLoaded } = useRecappedTicketIds();
  const unrecappedCount = recapLoaded
    ? getUnrecappedDoneTicketsForUser(tickets, recappedTicketIds, user.nik).length
    : 0;

  useEffect(() => {
    const updateCount = () => {
      const mobileEl = mobileShortcutsWrapRef.current;
      const desktopEl = desktopShortcutsWrapRef.current;
      const preferred = mobileOpen ? mobileEl : desktopEl;
      const el =
        preferred && preferred.clientHeight > 0
          ? preferred
          : mobileEl && mobileEl.clientHeight > 0
            ? mobileEl
            : desktopEl;
      if (!el || el.clientHeight <= 0) return;
      const count = Math.max(1, Math.floor((el.clientHeight + 2) / 30));
      setMaxShortcuts(count);
    };
    updateCount();
    const observer = new ResizeObserver(updateCount);
    if (desktopShortcutsWrapRef.current) observer.observe(desktopShortcutsWrapRef.current);
    if (mobileShortcutsWrapRef.current) observer.observe(mobileShortcutsWrapRef.current);
    return () => observer.disconnect();
  }, [mobileOpen]);

  const q = shortcutQuery.trim().toLowerCase();
  const shortcuts = tickets
    .filter((t) => {
      if (onlyMyShortcuts && t.executor_nik !== user.nik) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.unit.toLowerCase().includes(q) ||
        t.ticket_id.toLowerCase().includes(q)
      );
    })
    .slice(0, maxShortcuts);

  async function handleLogout() {
    clearDtoWorkspaceCache();
    clearRecappedTicketIdsCache();
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/dto/login");
    router.refresh();
  }

  async function handleSyncSheets() {
    if (syncing) return;
    setSyncing(true);
    try {
      clearDtoWorkspaceCache();
      clearRecappedTicketIdsCache();
      window.dispatchEvent(new CustomEvent("dto:sync-workspace"));
      await fetch("/api/dto/tickets", { cache: "no-store" });
      router.refresh();
    } finally {
      setSyncing(false);
    }
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || uploadingAvatar) return;

    setUploadingAvatar(true);
    try {
      const bitmap = await createImageBitmap(file);
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const minDim = Math.min(bitmap.width, bitmap.height);
      const sx = (bitmap.width - minDim) / 2;
      const sy = (bitmap.height - minDim) / 2;
      ctx.drawImage(bitmap, sx, sy, minDim, minDim, 0, 0, size, size);
      bitmap.close();

      let dataUrl = canvas.toDataURL("image/webp", 0.8);
      if (!dataUrl.startsWith("data:image/webp")) {
        dataUrl = canvas.toDataURL("image/jpeg", 0.8);
      }

      const res = await fetch(`/api/dto/users/${encodeURIComponent(user.nik)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar_url: dataUrl }),
      });
      if (res.ok) {
        clearDtoWorkspaceCache();
        window.dispatchEvent(new CustomEvent("dto:sync-workspace"));
        router.refresh();
      }
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleRemoveAvatar() {
    if (uploadingAvatar || !user.avatar_url) return;
    setUploadingAvatar(true);
    try {
      const res = await fetch(`/api/dto/users/${encodeURIComponent(user.nik)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar_url: "" }),
      });
      if (res.ok) {
        clearDtoWorkspaceCache();
        window.dispatchEvent(new CustomEvent("dto:sync-workspace"));
        router.refresh();
      }
    } finally {
      setUploadingAvatar(false);
    }
  }

  const todayFormatted = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const renderSidebarContent = (
    shortcutsRef: React.RefObject<HTMLDivElement | null>,
    showLogo: boolean
  ) => (
    <div
      className={`flex flex-col h-full gap-4 overflow-hidden ${
        showLogo ? "p-4" : "pt-5 px-4 pb-4"
      }`}
    >
      <div className="flex flex-col flex-1 min-h-0 gap-5">
        {showLogo && (
          <div className="flex items-center justify-between px-1 shrink-0">
            <Link href="/dto" className="flex items-center gap-2.5">
              <RuangDtoLogo className="w-8 h-8 shrink-0" />
              <div>
                <p className="text-sm font-bold text-[var(--sb-text)] leading-tight">Ruang DTO</p>
                <p className="text-[11px] text-[var(--sb-muted)]">Workspace Tim</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup menu"
              className="lg:hidden p-1.5 rounded-lg text-[var(--sb-muted)] hover:text-[var(--sb-text)]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        <SidebarNav
          pathname={pathname}
          verifyCount={verifyCount}
          unrecappedCount={unrecappedCount}
          onNavigate={() => setMobileOpen(false)}
        />

        {/* Pintasan Request dengan kotak search real-time */}
        <div className="flex flex-col flex-1 min-h-0 gap-2.5">
          <div className="px-1 flex items-center justify-between gap-1 shrink-0">
            <span className="text-[11px] font-semibold tracking-wider text-[var(--sb-subtle)] truncate">
              REQUEST
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setOnlyMyShortcuts((prev) => !prev)}
                aria-pressed={onlyMyShortcuts}
                title={onlyMyShortcuts ? "Tampilkan semua request" : "Filter request saya"}
                className={`h-7 px-2 inline-flex items-center gap-1 rounded-lg text-[11px] font-medium transition-colors ${
                  onlyMyShortcuts
                    ? "bg-[var(--sb-active-bg)] text-[var(--sb-active-text)] shadow-sm"
                    : "text-[var(--sb-muted)] hover:text-[var(--sb-text)] hover:bg-[var(--sb-hover)]"
                }`}
              >
                <User className="w-3 h-3 shrink-0" />
                <span>{onlyMyShortcuts ? "Saya" : "Semua"}</span>
              </button>
              <Link
                href="/dto/new"
                aria-label="Tambah tugas DTO"
                className="min-w-8 min-h-8 inline-flex items-center justify-center rounded-lg text-[var(--sb-muted)] hover:text-[var(--sb-text)] hover:bg-[var(--sb-hover)]"
              >
                <Plus className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="relative shrink-0">
            <Search className="w-3.5 h-3.5 text-[var(--sb-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Cari pintasan request"
              value={shortcutQuery}
              onChange={(e) => setShortcutQuery(e.target.value)}
              placeholder="Cari judul / unit..."
              className="w-full rounded-lg bg-[var(--sb-input-bg)] border border-[var(--sb-border)] pl-8 pr-2.5 py-1.5 text-xs text-[var(--sb-text)] placeholder:text-[var(--sb-subtle)]"
            />
          </div>

          <div ref={shortcutsRef} className="flex-1 min-h-0 overflow-hidden space-y-0.5">
            {shortcuts.length === 0 ? (
              <p className="px-2 py-2 text-xs text-[var(--sb-subtle)]">
                {onlyMyShortcuts && !q ? "Belum ada request saya" : "Tidak ditemukan"}
              </p>
            ) : (
              shortcuts.map((t) => {
                const isSelected = pathname === `/dto/tickets/${t.ticket_id}`;
                const ShortcutIcon = getRequestTypeIcon(t);
                return (
                  <Link
                    key={t.ticket_id}
                    href={`/dto/tickets/${t.ticket_id}`}
                    onClick={() => setMobileOpen(false)}
                    title={t.form_type || t.work_type}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                      isSelected
                        ? "bg-[var(--sb-hover)] text-[var(--sb-text)] font-semibold"
                        : "text-[var(--sb-muted)] hover:text-[var(--sb-text)] hover:bg-[var(--sb-hover)]"
                    }`}
                  >
                    <ShortcutIcon className="w-3.5 h-3.5 shrink-0 text-[var(--sb-icon)]" />
                    <span className="truncate">{t.title}</span>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Profil PIC & Logout */}
      <div className="pt-4 border-t border-[var(--sb-border)] space-y-2.5 shrink-0">
        <button
          type="button"
          onClick={handleSyncSheets}
          disabled={syncing}
          className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--sb-input-bg)] border border-[var(--sb-border)] text-[11px] font-medium text-[var(--sb-text)] hover:border-[var(--accent)] disabled:opacity-60 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[var(--accent-bright)] ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Menyinkronkan..." : "Sync Data Sheets"}
        </button>

        <div className="flex items-center gap-2.5 px-1">
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            onChange={handleAvatarChange}
            className="hidden"
          />
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={uploadingAvatar}
              title="Klik untuk ganti foto profil"
              className="relative w-8 h-8 rounded-full bg-[var(--sb-input-bg)] border border-[var(--sb-border)] text-[var(--sb-icon)] flex items-center justify-center text-xs font-bold shrink-0 overflow-hidden hover:border-[var(--accent)] transition-colors disabled:opacity-60"
            >
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                user.name.slice(0, 2)
              )}
            </button>
            {user.avatar_url && (
              <button
                type="button"
                onClick={handleRemoveAvatar}
                disabled={uploadingAvatar}
                aria-label="Hapus foto profil"
                title="Hapus foto profil"
                className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] text-[var(--st-rev-text)] flex items-center justify-center hover:brightness-110 disabled:opacity-60"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--sb-text)] truncate">{user.full_name}</p>
            <p className="text-[11px] text-[var(--sb-muted)] truncate">
              NIK {user.nik} • {user.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/"
            target="_blank"
            className="flex-1 text-center px-2.5 py-1.5 rounded-lg bg-[var(--sb-input-bg)] border border-[var(--sb-border)] text-[11px] font-medium text-[var(--sb-muted)] hover:text-[var(--sb-text)]"
          >
            Form Publik ↗
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] text-[11px] font-medium text-[var(--st-rev-text)] hover:brightness-110"
          >
            <LogOut className="w-3 h-3" />
            Keluar
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className={lockViewport ? "min-h-screen md:h-dvh md:overflow-hidden flex" : "min-h-screen flex"}>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 sticky top-0 h-screen">
        <div className="h-[61px] px-5 flex items-center shrink-0">
          <Link href="/dto" className="flex items-center gap-2.5">
            <RuangDtoLogo variant="brand" className="w-8 h-8 shrink-0" />
            <div>
              <p className="text-sm font-bold text-[var(--text-main)] leading-tight">Ruang DTO</p>
              <p className="text-[11px] text-[var(--text-subtle)]">Workspace Tim</p>
            </div>
          </Link>
        </div>
        <div
          style={{ background: "var(--sb-bg)" }}
          className="flex-1 min-h-0 rounded-tr-[32px] border-t border-r border-[var(--sb-border)] shadow-lg overflow-hidden"
        >
          {renderSidebarContent(desktopShortcutsWrapRef, false)}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            ref={drawerRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi Ruang DTO"
            style={{ background: "var(--sb-bg)" }}
            className="relative w-72 max-w-[85vw] border-r border-[var(--sb-border)] h-full z-10 focus:outline-none"
          >
            {renderSidebarContent(mobileShortcutsWrapRef, true)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div
        className={
          lockViewport
            ? "flex-1 min-w-0 flex flex-col md:min-h-0 md:overflow-hidden"
            : "flex-1 min-w-0 flex flex-col"
        }
      >
        <header className="shrink-0 min-h-[61px] sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-transparent backdrop-blur-md px-4 sm:px-7 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-main)]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="text-[var(--text-muted)] hidden sm:inline">Ruang DTO</span>
              <span className="text-[var(--text-subtle)] hidden sm:inline">/</span>
              <span className="font-semibold text-[var(--text-main)] truncate">{breadcrumb}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden md:inline text-xs text-[var(--text-muted)]">{todayFormatted}</span>
            <NotificationBell />
            <ThemeToggle />
            <Link
              href="/dto/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Tugas
            </Link>
          </div>
        </header>

        <main
          className={
            lockViewport
              ? "flex-1 px-4 sm:px-7 py-4 sm:py-5 max-w-7xl w-full mx-auto md:min-h-0 md:flex md:flex-col md:overflow-hidden"
              : "flex-1 px-4 sm:px-7 py-6 sm:py-8 max-w-7xl w-full mx-auto"
          }
        >
          {children}
        </main>
      </div>
    </div>
  );
}
