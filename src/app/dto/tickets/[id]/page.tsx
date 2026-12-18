"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  ExternalLink,
  FileSpreadsheet,
  Lightbulb,
  MessageCircle,
  MoreVertical,
  Paperclip,
  PauseCircle,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  Target,
  Trash2,
  UserCheck,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import { DtoShell } from "@/components/DtoShell";
import { parseAttachments } from "@/lib/upload-validation";
import { EditRequestModal } from "@/components/EditRequestModal";
import { AddToRecapConfirmModal } from "@/components/AddToRecapConfirmModal";
import { ModernSelect } from "@/components/ModernSelect";
import { MultiLinkInput } from "@/components/MultiLinkInput";
import { VerifyTicketModal, type VerifyMode } from "@/components/VerifyTicketModal";
import {
  computeTicketResponseTimes,
  formatDurationId,
  formatShortTimestampId,
} from "@/lib/response-time";
import {
  RecapFormModal,
  getDefaultMonthLabel,
  getTodayDateStr,
  type RecapFormState,
} from "@/components/RecapFormModal";
import {
  getCachedTicketDetail,
  setCachedTicketDetail,
  useDtoWorkspace,
} from "@/lib/use-dto-workspace";
import { useDialogA11y } from "@/lib/use-dialog-a11y";
import { copyToClipboard } from "@/lib/clipboard";
import {
  DEFAULT_RECAP_MASTER,
  DEFAULT_UNIT_OPTIONS,
  getDefaultUatCriteriaForFormType,
  getFormPayloadLabel,
} from "@/lib/form-templates";
import {
  broadcastRecapUpdated,
  buildRecapFormStateFromTicket,
  useRecappedTicketIds,
} from "@/lib/recap-prompt";
import type { MasterRecapOptions } from "@/lib/master-data";
import {
  DEFAULT_UAT_TEMPLATES,
  STATUS_LABELS,
  buildUatLink,
  buildWaUatUrl,
  getTaskCategory,
} from "@/lib/workflow";
import type { PublicDtoUser, TaskCategory, TicketDetail } from "@/types/domain";

type AdaptiveTextBlock =
  | { type: "list"; items: string[] }
  | { type: "paragraph"; text: string };

function isBulletLine(line: string): boolean {
  return /^(?:[-•*]|\d+[.)])\s+/.test(line);
}

function stripBulletPrefix(line: string): string {
  return line.replace(/^(?:[-•*]|\d+[.)])\s+/, "").trim();
}

function splitAdaptiveTicketText(
  goalVal: string,
  detailNotesVal: string,
  fallbackTitle: string
): { heroHeadline: string; blocks: AdaptiveTextBlock[] } {
  const goalLines = goalVal
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const noteLines = detailNotesVal
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  let heroHeadline = "";
  let detailLines: string[] = [];

  if (goalLines.length === 0) {
    if (noteLines.length > 0 && !isBulletLine(noteLines[0]) && noteLines[0].length <= 220) {
      heroHeadline = noteLines[0];
      detailLines = noteLines.slice(1);
    } else if (noteLines.length > 0) {
      heroHeadline = "";
      detailLines = noteLines;
    } else {
      heroHeadline = fallbackTitle;
      detailLines = [];
    }
  } else if (!isBulletLine(goalLines[0]) && goalLines[0].length <= 220) {
    heroHeadline = goalLines[0];
    detailLines = [...goalLines.slice(1), ...noteLines];
  } else {
    heroHeadline = "";
    detailLines = [...goalLines, ...noteLines];
  }

  const blocks: AdaptiveTextBlock[] = [];
  for (const line of detailLines) {
    if (isBulletLine(line)) {
      const cleaned = stripBulletPrefix(line);
      if (!cleaned) continue;
      const last = blocks[blocks.length - 1];
      if (last && last.type === "list") {
        last.items.push(cleaned);
      } else {
        blocks.push({ type: "list", items: [cleaned] });
      }
    } else {
      blocks.push({ type: "paragraph", text: line });
    }
  }

  return { heroHeadline, blocks };
}

function autoResizeTextarea(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}

export default function DtoTicketDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const ticketId = params.id;
  const { user, users: workspaceUsers, tickets, reload: reloadWorkspace } = useDtoWorkspace();
  const { recappedTicketIds, loaded: recapLoaded } = useRecappedTicketIds();
  const [recapConfirm, setRecapConfirm] = useState<{ open: boolean; isMaintenance: boolean }>({
    open: false,
    isMaintenance: false,
  });

  const [detail, setDetail] = useState<TicketDetail | null>(() =>
    getCachedTicketDetail(ticketId)
  );
  const [users, setUsers] = useState<PublicDtoUser[]>([]);
  const [loading, setLoading] = useState(() => !getCachedTicketDetail(ticketId));
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskError, setNewTaskError] = useState("");
  const newTaskInputRef = useRef<HTMLInputElement>(null);
  const [reminderMode, setReminderMode] = useState<"VIEW" | "ADD" | "EDIT" | "DELETE">("VIEW");
  const [reminderDrafts, setReminderDrafts] = useState<Record<string, string>>({});
  const [reminderError, setReminderError] = useState("");
  const [selectedDeleteTaskIds, setSelectedDeleteTaskIds] = useState<Set<string>>(() => new Set());
  const [savingReminders, setSavingReminders] = useState(false);
  const [uatCriteria, setUatCriteria] = useState<string[]>([]);
  const [masterUatTemplate, setMasterUatTemplate] = useState<string[]>([]);
  const [newUatCriterion, setNewUatCriterion] = useState("");
  const [newUatError, setNewUatError] = useState("");
  const newUatInputRef = useRef<HTMLInputElement>(null);
  const [showUatMoreMenu, setShowUatMoreMenu] = useState(false);
  const uatMoreMenuRef = useRef<HTMLDivElement>(null);
  const [showUatApproveMenu, setShowUatApproveMenu] = useState(false);
  const uatApproveMenuRef = useRef<HTMLDivElement>(null);
  const [actionMenuOpen, setActionMenuOpen] = useState(false);
  const actionMenuRef = useRef<HTMLDivElement>(null);
  const [uatOutputUrl, setUatOutputUrl] = useState("");
  const [uatQueryUrl, setUatQueryUrl] = useState("");
  const [savingPic, setSavingPic] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [reopenNote, setReopenNote] = useState("");
  const [showReopenForm, setShowReopenForm] = useState(false);
  const [showUpdateForm, setShowUpdateForm] = useState(false);
  const updateDialogRef = useDialogA11y(showUpdateForm, () => setShowUpdateForm(false));
  const reopenDialogRef = useDialogA11y(showReopenForm, () => setShowReopenForm(false));
  const [recapModalOpen, setRecapModalOpen] = useState(false);
  const [savingRecap, setSavingRecap] = useState(false);
  const [recapFormError, setRecapFormError] = useState("");
  const [editRequestOpen, setEditRequestOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingTicket, setDeletingTicket] = useState(false);
  const deleteDialogRef = useDialogA11y(deleteConfirmOpen, () => setDeleteConfirmOpen(false));
  const [verifyState, setVerifyState] = useState<{ open: boolean; mode: VerifyMode }>({
    open: false,
    mode: "WORK",
  });
  const [masterOptions, setMasterOptions] = useState<MasterRecapOptions>(() => ({
    units: [...DEFAULT_UNIT_OPTIONS],
    ruang_lingkup: [...DEFAULT_RECAP_MASTER.ruang_lingkup],
    jenis_kegiatan: [...DEFAULT_RECAP_MASTER.jenis_kegiatan],
    digitalisasi: [...DEFAULT_RECAP_MASTER.digitalisasi],
    jenis_digital: [...DEFAULT_RECAP_MASTER.jenis_digital],
    analisis: [...DEFAULT_RECAP_MASTER.analisis],
  }));
  const [recapFormState, setRecapFormState] = useState<RecapFormState>(() => ({
    period_month: getDefaultMonthLabel(),
    work_scope: "TIM",
    unit: "",
    work_type: "VISUALISASI",
    title: "",
    description: "",
    pillar: "DIGITAL",
    platform: "SUPERSET",
    analytics_type: "DESCRIPTIVE",
    query_doc_url: "",
    deliverable_url: "",
    executor_nik: "",
    date_str: getTodayDateStr(),
  }));
  const [updateDesc, setUpdateDesc] = useState("");
  const [updateMonth, setUpdateMonth] = useState(() =>
    new Date().toLocaleDateString("id-ID", { month: "long", year: "numeric" })
  );
  const [toast, setToast] = useState("");
  const [copiedUat, setCopiedUat] = useState(false);

  const loadDetail = useCallback(async () => {
    const cached = getCachedTicketDetail(ticketId);
    if (cached) {
      setDetail(cached);
      setLoading(false);
    } else {
      setDetail(null);
      setLoading(true);
    }
    try {
      const res = await fetch(`/api/dto/tickets/${encodeURIComponent(ticketId)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      const nextDetail: TicketDetail = {
        ticket: json.ticket,
        workTasks: json.workTasks ?? [],
        uatItems: json.uatItems ?? [],
        logs: json.logs ?? [],
      };
      setCachedTicketDetail(ticketId, nextDetail);
      setDetail(nextDetail);
      setUsers(json.users ?? []);
      const loadedMasterUat: string[] = Array.isArray(json.uatTemplateCriteria)
        ? json.uatTemplateCriteria
        : [];
      setMasterUatTemplate(loadedMasterUat);
      setUatOutputUrl(json.ticket.deliverable_url ?? "");
      setUatQueryUrl(json.ticket.query_doc_url ?? "");
      const loadedUatItems: TicketDetail["uatItems"] = json.uatItems ?? [];
      const loadedLogs: TicketDetail["logs"] = json.logs ?? [];
      const prevCycleCriteria = loadedUatItems
        .filter((u) => u.uat_cycle === json.ticket.current_uat_cycle)
        .sort((a, b) => a.order_no - b.order_no)
        .map((u) => u.criterion.trim())
        .filter(Boolean);
      const byFormType =
        loadedMasterUat.length > 0
          ? loadedMasterUat
          : getDefaultUatCriteriaForFormType(json.ticket.form_type);
      const fallbackByWorkType =
        DEFAULT_UAT_TEMPLATES[json.ticket.work_type === "APLIKASI" ? "APLIKASI" : "VISUALISASI"];
      const defaultCriteria = byFormType.length > 0 ? byFormType : fallbackByWorkType;
      const baseCriteria = prevCycleCriteria.length > 0 ? prevCycleCriteria : defaultCriteria;
      const combinedCriteria = [...baseCriteria];
      if (json.ticket.status === "REVISION") {
        const revLog = loadedLogs.find(
          (l) => (l.action === "UAT_REVISION" || l.action === "REVISION_REQUEST") && l.note.trim()
        );
        if (revLog) {
          for (const line of revLog.note.split(/\r?\n/)) {
            const clean = line.trim();
            if (clean && !combinedCriteria.includes(clean)) {
              combinedCriteria.push(clean);
            }
          }
        }
      }
      if (combinedCriteria.length > 0) {
        setUatCriteria((prev) => (prev.length > 0 ? prev : combinedCriteria));
      }
    } finally {
      setLoading(false);
    }
  }, [ticketId]);

  useEffect(() => {
    loadDetail();
    fetch("/api/dto/master-recap", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.units?.length) {
          setMasterOptions(data);
        }
      })
      .catch(() => {});
  }, [loadDetail]);

  useEffect(() => {
    if (!showUatMoreMenu && !showUatApproveMenu && !actionMenuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (uatMoreMenuRef.current && !uatMoreMenuRef.current.contains(e.target as Node)) {
        setShowUatMoreMenu(false);
      }
      if (uatApproveMenuRef.current && !uatApproveMenuRef.current.contains(e.target as Node)) {
        setShowUatApproveMenu(false);
      }
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setActionMenuOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowUatMoreMenu(false);
        setShowUatApproveMenu(false);
        setActionMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [showUatMoreMenu, showUatApproveMenu, actionMenuOpen]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">
        Memuat Ruang DTO...
      </div>
    );
  }

  if (loading || !detail) {
    return (
      <DtoShell user={user} tickets={tickets} breadcrumb={ticketId}>
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-sm text-[var(--text-muted)]">
          <div className="w-6 h-6 rounded-full border-2 border-[var(--border-strong)] border-t-[var(--accent-bright)] animate-spin" />
          <span>Memuat detail tiket {ticketId}...</span>
        </div>
      </DtoShell>
    );
  }

  const { ticket, workTasks, uatItems, logs } = detail;
  const allUsers = users.length > 0 ? users : workspaceUsers;
  const pic = allUsers.find((u) => u.nik === ticket.executor_nik);
  const activeUatItems = uatItems.filter((u) => u.uat_cycle === ticket.current_uat_cycle);

  async function claimPicOnly() {
    setBusyAction(true);
    try {
      const res = await fetch(`/api/dto/tickets/${ticketId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ executor_nik: user?.nik, version: ticket.version }),
      });
      if (!res.ok) {
        const j = await res.json();
        notify(j.error || "Gagal mengambil PIC.");
        return;
      }
      notify("PIC diisi. Status otomatis menjadi Dikerjakan.");
      await Promise.all([loadDetail(), reloadWorkspace()]);
    } finally {
      setBusyAction(false);
    }
  }

  async function startWork() {
    setBusyAction(true);
    try {
      const res = await fetch(`/api/dto/tickets/${ticketId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "START_WORK", version: ticket.version }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Gagal memulai pengerjaan.");
        return;
      }
      notify("Status dipindahkan ke Dikerjakan.");
      await Promise.all([loadDetail(), reloadWorkspace()]);
    } finally {
      setBusyAction(false);
    }
  }

  async function completeInternal() {
    setBusyAction(true);
    try {
      const res = await fetch(`/api/dto/tickets/${ticketId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "COMPLETE_INTERNAL", version: ticket.version }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Gagal menyelesaikan tugas.");
        return;
      }
      notify("Tugas internal selesai.");
      await Promise.all([loadDetail(), reloadWorkspace()]);
      if (!recappedTicketIds.has(ticket.ticket_id)) {
        setRecapConfirm({ open: true, isMaintenance: false });
      }
    } finally {
      setBusyAction(false);
    }
  }

  function openAddReminder() {
    setReminderMode("ADD");
    setNewTaskError("");
    setReminderError("");
    requestAnimationFrame(() => newTaskInputRef.current?.focus());
  }

  function cancelReminderMode() {
    setReminderMode("VIEW");
    setReminderError("");
    setNewTaskError("");
    setSelectedDeleteTaskIds(new Set());
  }

  async function handleAddTask(e: FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim()) {
      setNewTaskError("Harap isi teks reminder terlebih dahulu.");
      newTaskInputRef.current?.focus();
      return;
    }
    setNewTaskError("");
    setSavingReminders(true);
    try {
      const res = await fetch(`/api/dto/tickets/${ticketId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTaskTitle.trim() }),
      });
      if (res.ok) {
        setNewTaskTitle("");
        setReminderMode("VIEW");
        await Promise.all([loadDetail(), reloadWorkspace()]);
      } else {
        const json = await res.json().catch(() => ({}));
        setNewTaskError(json.error || "Gagal menambah reminder.");
      }
    } finally {
      setSavingReminders(false);
    }
  }

  function openBulkEditReminders() {
    const drafts: Record<string, string> = {};
    for (const w of workTasks) {
      drafts[w.task_id] = w.title;
    }
    setReminderDrafts(drafts);
    setReminderError("");
    setReminderMode("EDIT");
  }

  async function handleSaveBulkEditReminders() {
    const emptyExists = workTasks.some((w) => !(reminderDrafts[w.task_id] ?? "").trim());
    if (emptyExists) {
      setReminderError("Semua reminder harus diisi.");
      return;
    }
    setSavingReminders(true);
    setReminderError("");
    try {
      for (const w of workTasks) {
        const nextTitle = (reminderDrafts[w.task_id] ?? "").trim();
        if (nextTitle === w.title.trim()) continue;
        const res = await fetch(`/api/dto/tickets/${ticketId}/tasks/${w.task_id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: nextTitle }),
        });
        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          setReminderError(json.error || "Gagal memperbarui reminder.");
          return;
        }
      }
      setReminderMode("VIEW");
      await Promise.all([loadDetail(), reloadWorkspace()]);
    } catch {
      setReminderError("Koneksi bermasalah saat menyimpan reminder.");
    } finally {
      setSavingReminders(false);
    }
  }

  function openDeleteReminders() {
    setSelectedDeleteTaskIds(new Set());
    setReminderError("");
    setReminderMode("DELETE");
  }

  function toggleDeleteTaskId(taskId: string) {
    setSelectedDeleteTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  }

  async function handleConfirmDeleteReminders() {
    if (selectedDeleteTaskIds.size === 0) return;
    setSavingReminders(true);
    setReminderError("");
    try {
      for (const taskId of Array.from(selectedDeleteTaskIds)) {
        const res = await fetch(`/api/dto/tickets/${ticketId}/tasks/${taskId}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          setReminderError(json.error || "Gagal menghapus reminder.");
          return;
        }
      }
      setSelectedDeleteTaskIds(new Set());
      setReminderMode("VIEW");
      await Promise.all([loadDetail(), reloadWorkspace()]);
    } catch {
      setReminderError("Koneksi bermasalah saat menghapus reminder.");
    } finally {
      setSavingReminders(false);
    }
  }

  function loadUatTemplate() {
    const byFormType =
      masterUatTemplate.length > 0
        ? masterUatTemplate
        : getDefaultUatCriteriaForFormType(ticket.form_type);
    const typeKey = ticket.work_type === "APLIKASI" ? "APLIKASI" : "VISUALISASI";
    const template = byFormType.length > 0 ? byFormType : DEFAULT_UAT_TEMPLATES[typeKey];
    setUatCriteria(template);
    setNewUatCriterion("");
    setNewUatError("");
  }

  function handleAddUatCriterion() {
    const lines = newUatCriterion
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setNewUatError("Harap isi poin checklist UAT terlebih dahulu.");
      newUatInputRef.current?.focus();
      return;
    }
    setNewUatError("");
    setUatCriteria((prev) => [...prev, ...lines]);
    setNewUatCriterion("");
  }

  function handleUpdateUatCriterion(index: number, value: string) {
    setUatCriteria((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  }

  function handleRemoveUatCriterion(index: number) {
    setUatCriteria((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmitUat(e: FormEvent) {
    e.preventDefault();
    const pendingLines = newUatCriterion
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const criteria = [...uatCriteria, ...pendingLines]
      .map((s) => s.trim())
      .filter(Boolean);
    if (criteria.length === 0) {
      notify("Isi minimal 1 poin checklist UAT.");
      return;
    }
    setBusyAction(true);
    try {
      const res = await fetch(`/api/dto/tickets/${ticketId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SUBMIT_UAT",
          deliverable_url: uatOutputUrl.trim(),
          query_doc_url: uatQueryUrl.trim(),
          uat_criteria: criteria,
          version: ticket.version,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Gagal mengirim ke UAT.");
        return;
      }
      setNewUatCriterion("");
      notify("Berhasil dikirim ke Menunggu UAT!");
      await Promise.all([loadDetail(), reloadWorkspace()]);
    } finally {
      setBusyAction(false);
    }
  }

  async function approveUatByDto() {
    setBusyAction(true);
    try {
      const res = await fetch(`/api/dto/tickets/${ticketId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "APPROVE_UAT", version: ticket.version }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Gagal menyelesaikan UAT.");
        return;
      }
      notify("UAT disetujui & tiket selesai!");
      await Promise.all([loadDetail(), reloadWorkspace()]);
      if (!recappedTicketIds.has(ticket.ticket_id)) {
        setRecapConfirm({ open: true, isMaintenance: false });
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleChangePic(nextNik: string) {
    setSavingPic(true);
    try {
      const res = await fetch(`/api/dto/tickets/${ticketId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          executor_nik: nextNik,
          version: ticket.version,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Gagal memperbarui PIC.");
        return;
      }
      notify("PIC diperbarui.");
      await Promise.all([loadDetail(), reloadWorkspace()]);
    } finally {
      setSavingPic(false);
    }
  }

  async function completeUpdate() {
    setBusyAction(true);
    try {
      const res = await fetch(`/api/dto/tickets/${ticketId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "COMPLETE_UPDATE", version: ticket.version }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Gagal menyelesaikan update.");
        return;
      }
      notify("Update / Maintenance selesai.");
      await Promise.all([loadDetail(), reloadWorkspace()]);
      setRecapConfirm({ open: true, isMaintenance: true });
    } finally {
      setBusyAction(false);
    }
  }

  async function reopenToRevision() {
    if (!reopenNote.trim()) {
      notify("Isi catatan revisi terlebih dahulu.");
      return;
    }
    setBusyAction(true);
    try {
      const res = await fetch(`/api/dto/tickets/${ticketId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REOPEN_REVISION",
          revision_note: reopenNote.trim(),
          version: ticket.version,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Gagal membuka kembali revisi.");
        return;
      }
      setReopenNote("");
      setShowReopenForm(false);
      notify("Tiket dikembalikan ke status Revisi.");
      await Promise.all([loadDetail(), reloadWorkspace()]);
    } finally {
      setBusyAction(false);
    }
  }

  async function handleSaveUpdateRecap(e: FormEvent) {
    e.preventDefault();
    if (!updateDesc.trim()) {
      notify("Isi deskripsi update / maintenance terlebih dahulu.");
      return;
    }
    setBusyAction(true);
    try {
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, "0");
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const dateStr = `${dd}/${mm}/${now.getFullYear()}`;

      const res = await fetch("/api/dto/recap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_ticket_id: ticket.ticket_id,
          period_month: updateMonth.trim(),
          work_scope: ticket.work_scope || "TIM",
          unit: ticket.unit,
          work_type: "UPDATE / MAINTENANCE",
          title: ticket.title,
          description: updateDesc.trim(),
          pillar: ticket.pillar || "DIGITAL",
          platform: ticket.platform || (ticket.work_type === "APLIKASI" ? "WEB" : "SUPERSET"),
          analytics_type: ticket.analytics_type || "DESCRIPTIVE",
          query_doc_url: uatQueryUrl.trim(),
          deliverable_url: uatOutputUrl.trim(),
          executor_nik: ticket.executor_nik || user?.nik || "",
          date_str: dateStr,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || "Gagal mencatat update ke rekapan.");
        return;
      }

      if (
        uatOutputUrl.trim() !== ticket.deliverable_url ||
        uatQueryUrl.trim() !== ticket.query_doc_url
      ) {
        await fetch(`/api/dto/tickets/${ticketId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            deliverable_url: uatOutputUrl.trim(),
            query_doc_url: uatQueryUrl.trim(),
            version: ticket.version,
          }),
        });
      }

      setUpdateDesc("");
      setShowUpdateForm(false);
      broadcastRecapUpdated();
      notify("Update / Maintenance berhasil dicatat ke Rekapan DTO.");
      await Promise.all([loadDetail(), reloadWorkspace()]);
    } finally {
      setBusyAction(false);
    }
  }

  function openAddToRecapModal(isMaintenance = false) {
    if (!detail?.ticket) return;
    setRecapFormError("");
    setRecapFormState(
      buildRecapFormStateFromTicket(detail.ticket, {
        fallbackNik: user?.nik,
        jenisKegiatanOptions: masterOptions.jenis_kegiatan,
        isMaintenance,
      })
    );
    setRecapModalOpen(true);
  }

  async function handleSaveRecapModal(e: FormEvent) {
    e.preventDefault();
    setRecapFormError("");
    setSavingRecap(true);
    try {
      const res = await fetch("/api/dto/recap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(recapFormState),
      });
      const json = await res.json();
      if (!res.ok) {
        setRecapFormError(json.error || "Gagal menyimpan rekapan.");
        return;
      }
      setRecapModalOpen(false);
      broadcastRecapUpdated();
      notify("Berhasil ditambahkan ke Rekapan DTO.");
    } catch {
      setRecapFormError("Koneksi bermasalah saat menyimpan rekapan.");
    } finally {
      setSavingRecap(false);
    }
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const magicLink = buildUatLink(ticket, origin);
  const waHref = buildWaUatUrl(ticket, origin);

  async function copyUatLink() {
    const ok = await copyToClipboard(magicLink);
    if (!ok) {
      notify("Gagal menyalin link. Salin manual dari address bar UAT.");
      return;
    }
    setCopiedUat(true);
    notify("Link UAT tersalin.");
    setTimeout(() => setCopiedUat(false), 2000);
  }

  async function handleDeleteTicket() {
    if (!ticket) return;
    setDeletingTicket(true);
    try {
      const res = await fetch(`/api/dto/tickets/${ticket.ticket_id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        notify(json.error || "Gagal menghapus request.");
        return;
      }
      setDeleteConfirmOpen(false);
      await reloadWorkspace();
      router.push("/dto/requests");
    } catch {
      notify("Koneksi bermasalah saat menghapus request.");
    } finally {
      setDeletingTicket(false);
    }
  }

  async function handleReopenRequest() {
    if (!ticket) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/dto/tickets/${ticket.ticket_id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REOPEN_REQUEST", version: ticket.version }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(json.error || "Gagal membuka kembali request.");
        return;
      }
      await Promise.all([loadDetail(), reloadWorkspace()]);
      notify("Request dibuka kembali ke tahap Verifikasi.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleChangeTaskCategory(nextCat: "" | TaskCategory) {
    if (!ticket) return;
    const nextPayload = { ...(ticket.form_payload ?? {}) };
    if (nextCat) {
      nextPayload.task_category = nextCat;
    } else {
      delete nextPayload.task_category;
    }
    const res = await fetch(`/api/dto/tickets/${ticket.ticket_id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        version: ticket.version,
        form_payload: nextPayload,
      }),
    });
    if (res.ok) {
      await Promise.all([loadDetail(), reloadWorkspace()]);
      notify(nextCat ? `Kategori diubah ke ${nextCat}.` : "Kategori dikosongkan.");
    }
  }

  const isPreWorkStatus =
    ticket.status === "SUBMITTED" ||
    ticket.status === "ON_HOLD" ||
    ticket.status === "REJECTED";
  const fallbackBackHref = isPreWorkStatus ? "/dto/verifikasi" : "/dto/kanban";
  const backLabel = "Kembali ke halaman sebelumnya";

  function handleBack() {
    if (
      typeof window !== "undefined" &&
      window.history.length > 1 &&
      (!document.referrer || document.referrer.startsWith(window.location.origin))
    ) {
      router.back();
      return;
    }
    router.push(fallbackBackHref);
  }
  const currentTaskCategory = getTaskCategory(ticket);
  const headerPayload = (ticket.form_payload ?? {}) as Record<string, unknown>;
  const headerPriority = String(headerPayload.priority ?? "").trim();
  const headerNeededDate = String(headerPayload.needed_date ?? "").trim();
  const headerPriorityBadgeClass =
    headerPriority === "Tinggi"
      ? "bg-[var(--st-rev-bg)] border-[var(--st-rev-border)] text-[var(--st-rev-text)]"
      : headerPriority === "Sedang"
      ? "bg-[var(--st-uat-bg)] border-[var(--st-uat-border)] text-[var(--st-uat-text)]"
      : "bg-[var(--st-prog-bg)] border-[var(--st-prog-border)] text-[var(--st-prog-text)]";

  return (
    <DtoShell user={user} tickets={tickets} breadcrumb={`${ticket.ticket_id}`}>
      <div className="space-y-6">
        <div
          className="rounded-2xl p-4 sm:p-5 text-white shadow-md space-y-3"
          style={{ background: "var(--hero-bg)" }}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <button
                type="button"
                onClick={handleBack}
                aria-label={backLabel}
                title={backLabel}
                className="w-10 h-10 rounded-full bg-white/10 border border-white/20 text-white/90 hover:bg-white/20 inline-flex items-center justify-center shrink-0 transition"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#b3cfe5]">
                  <span>{ticket.ticket_id}</span>
                  <span>•</span>
                  <span>{ticket.unit}</span>
                  <span>•</span>
                  <span>{ticket.work_type}</span>
                  {currentTaskCategory && (
                    <>
                      <span>•</span>
                      <span
                        className={`px-2 py-0.5 rounded-md font-sans text-[10px] font-bold ${
                          currentTaskCategory === "SPRINT"
                            ? "bg-[var(--st-prog-bg)] text-[var(--st-prog-text)]"
                            : "bg-[var(--sec-violet-soft)] text-[var(--sec-violet-text)]"
                        }`}
                      >
                        {currentTaskCategory}
                      </span>
                    </>
                  )}
                  <span>•</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-sans text-[10px] font-bold border ${
                      ticket.status === "SUBMITTED"
                        ? "bg-[var(--st-req-bg)] border-[var(--st-req-border)] text-[var(--st-req-text)]"
                        : ticket.status === "ON_HOLD"
                        ? "bg-[var(--st-hold-bg)] border-[var(--st-hold-border)] text-[var(--st-hold-text)]"
                        : ticket.status === "REJECTED"
                        ? "bg-[var(--st-rej-bg)] border-[var(--st-rej-border)] text-[var(--st-rej-text)]"
                        : ticket.status === "IN_PROGRESS"
                        ? "bg-[var(--st-prog-bg)] border-[var(--st-prog-border)] text-[var(--st-prog-text)]"
                        : ticket.status === "UAT_REVIEW"
                        ? "bg-[var(--st-uat-bg)] border-[var(--st-uat-border)] text-[var(--st-uat-text)]"
                        : ticket.status === "REVISION"
                        ? "bg-[var(--st-rev-bg)] border-[var(--st-rev-border)] text-[var(--st-rev-text)]"
                        : "bg-[var(--st-done-bg)] border-[var(--st-done-border)] text-[var(--st-done-text)]"
                    }`}
                  >
                    {STATUS_LABELS[ticket.status]}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-white mt-1 leading-snug">
                  {ticket.title}
                </h1>
                {!ticket.form_payload && ticket.description && (
                  <p className="text-sm text-[#cbdff0] mt-1">{ticket.description}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {ticket.status === "DONE" && (
                <>
                  <button
                    type="button"
                    title="Update / Maintenance"
                    onClick={() => {
                      setShowUpdateForm(true);
                      setShowReopenForm(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500 text-white text-xs font-semibold hover:brightness-110 shadow-sm transition"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Update
                  </button>
                  <button
                    type="button"
                    title="Minta Revisi"
                    onClick={() => {
                      setShowReopenForm(true);
                      setShowUpdateForm(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--cta-reject-bg)] text-white text-xs font-semibold hover:brightness-110 shadow-sm transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Revisi
                  </button>
                </>
              )}
              {ticket.status === "SUBMITTED" && (
                <button
                  type="button"
                  onClick={() => setVerifyState({ open: true, mode: "WORK" })}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--cta-verif-bg)] text-white text-xs font-semibold hover:brightness-110 shadow-sm transition"
                >
                  Verifikasi →
                </button>
              )}
              {ticket.source_type === "INTERNAL_TASK" && ticket.status === "IN_PROGRESS" && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={completeInternal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--sec-emerald-solid)] text-[var(--sec-emerald-ink)] text-xs font-semibold hover:brightness-110 shadow-sm transition"
                >
                  Tandai Selesai ✓
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditRequestOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--sec-amber-solid)] text-[var(--sec-amber-ink)] text-xs font-semibold hover:brightness-110 shadow-sm transition"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Isi
              </button>
              {ticket.status !== "SUBMITTED" && ticket.status !== "REJECTED" && (
                <button
                  type="button"
                  onClick={() => openAddToRecapModal(false)}
                  title="Catat ke Rekapan DTO"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--sec-emerald-solid)] text-[var(--sec-emerald-ink)] text-xs font-semibold hover:brightness-110 shadow-sm transition"
                >
                  <span className="w-6 h-6 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                  </span>
                  Rekapan
                </button>
              )}

              <div ref={actionMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setActionMenuOpen((prev) => !prev)}
                  aria-label="Aksi lainnya"
                  aria-expanded={actionMenuOpen}
                  className="w-9 h-9 rounded-xl bg-white/10 border border-white/20 text-white hover:bg-white/20 inline-flex items-center justify-center transition"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {actionMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-xl p-1.5 z-30 space-y-1 text-xs">
                    {ticket.status !== "SUBMITTED" && (
                      <div className="px-2 py-1.5 border-b border-[var(--border-subtle)] space-y-1.5">
                        <p className="text-[11px] font-semibold text-[var(--text-subtle)]">
                          Kategori Pekerjaan
                        </p>
                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              { value: "", label: "Belum" },
                              { value: "SPRINT", label: "Sprint" },
                              { value: "PROJEK", label: "Projek" },
                            ] as const
                          ).map((opt) => {
                            const active = currentTaskCategory === opt.value;
                            return (
                              <button
                                key={opt.label}
                                type="button"
                                onClick={() => {
                                  setActionMenuOpen(false);
                                  handleChangeTaskCategory(opt.value as "" | TaskCategory);
                                }}
                                className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition ${
                                  active
                                    ? "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]"
                                    : "bg-[var(--bg-surface-2)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-main)]"
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {ticket.status === "IN_PROGRESS" && (
                      <button
                        type="button"
                        onClick={() => {
                          setActionMenuOpen(false);
                          setVerifyState({ open: true, mode: "HOLD" });
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left font-semibold text-[var(--st-hold-text)] hover:bg-[var(--st-hold-bg)] transition"
                      >
                        <PauseCircle className="w-3.5 h-3.5" />
                        Tunda Tiket
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActionMenuOpen(false);
                        setDeleteConfirmOpen(true);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left font-semibold text-[var(--st-rev-text)] hover:bg-[var(--st-rev-bg)] transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus Tiket
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {(ticket.form_type || headerPriority || headerNeededDate) && (
            <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-white/15 text-xs">
              {ticket.form_type && (
                <span className="px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-white font-semibold">
                  {ticket.form_type}
                </span>
              )}
              {headerPriority && (
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-semibold ${headerPriorityBadgeClass}`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                  Prioritas: {headerPriority}
                </span>
              )}
              {headerNeededDate && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0a1931]/65 border border-white/15 text-[#e2eef8] font-medium">
                  <Calendar className="w-3.5 h-3.5" />
                  {headerNeededDate}
                </span>
              )}
            </div>
          )}
        </div>

        {ticket.status === "DONE" && recapLoaded && !recappedTicketIds.has(ticket.ticket_id) && (
          <section className="rounded-2xl bg-[var(--st-hold-bg)] border border-[var(--st-hold-border)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[var(--bg-surface)] border border-[var(--st-hold-border)] text-[var(--st-hold-text)] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-4 h-4" />
              </span>
              <p className="text-xs font-semibold text-[var(--st-hold-text)]">
                Tiket ini sudah Selesai tapi belum tercatat di Rekapan DTO.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAddToRecapModal(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 transition shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah ke Rekapan
            </button>
          </section>
        )}

        {ticket.status === "SUBMITTED" && (
          <section className="rounded-2xl bg-[var(--st-req-bg)] border border-[var(--st-req-border)] ring-1 ring-[var(--st-req-dot)]/20 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
            <div className="flex items-start gap-3 min-w-0">
              <span className="mt-1 w-3 h-3 rounded-full bg-[var(--st-req-dot)] shrink-0 ring-4 ring-[var(--st-req-dot)]/20" />
              <div className="space-y-0.5">
                <h2 className="text-sm font-bold text-[var(--st-req-text)]">
                  Request Masih Menunggu Verifikasi
                </h2>
                <p className="text-xs text-[var(--st-req-text)]/90">
                  Tinjau isi request lalu pilih tindak lanjut: Kerjakan (tentukan PIC &amp; Sprint/Projek), Tunda, atau Tolak.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busyAction}
                onClick={() => setVerifyState({ open: true, mode: "WORK" })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110"
              >
                Kerjakan →
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => setVerifyState({ open: true, mode: "HOLD" })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--st-hold-bg)] border border-[var(--st-hold-border)] text-xs font-semibold text-[var(--st-hold-text)] hover:brightness-95"
              >
                <PauseCircle className="w-3.5 h-3.5" />
                Tunda
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => setVerifyState({ open: true, mode: "REJECT" })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--st-rej-bg)] border border-[var(--st-rej-border)] text-xs font-semibold text-[var(--st-rej-text)] hover:brightness-95"
              >
                <XCircle className="w-3.5 h-3.5" />
                Tolak
              </button>
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-6">
            {(ticket.form_type || ticket.form_payload || ticket.attachment_url) && (() => {
              const payload = (ticket.form_payload ?? {}) as Record<string, unknown>;
              const periodModeVal = String(payload.period_mode ?? "").trim();
              const periodStartVal = String(payload.period_start ?? "").trim();
              const periodEndVal = String(payload.period_end ?? "").trim();
              const periodDisplay =
                periodModeVal ||
                (periodStartVal || periodEndVal
                  ? `${periodStartVal || "..."} s/d ${periodEndVal || "..."}`
                  : "");

              const goalVal = String(payload.goal ?? "").trim();
              const priorityReasonVal = String(payload.priority_reason ?? "").trim();
              const detailNotesVal = String(payload.detail_notes ?? "").trim();

              const dashboardRows = Array.isArray(payload.dashboard_rows)
                ? (payload.dashboard_rows as Array<{ scope?: string; insight?: string }>)
                : [];
              const formFields = Array.isArray(payload.form_fields)
                ? (payload.form_fields as Array<{
                    name?: string;
                    type?: string;
                    required?: string;
                    validation?: string;
                    options?: string;
                  }>)
                : [];
              const dataColumns = Array.isArray(payload.data_columns)
                ? (payload.data_columns as Array<{ name?: string; note?: string }>)
                : [];

              const handledKeys = new Set([
                "attachment_url",
                "attachment_name",
                "priority",
                "needed_date",
                "period_mode",
                "period_start",
                "period_end",
                "goal",
                "priority_reason",
                "detail_notes",
                "dashboard_rows",
                "form_fields",
                "data_columns",
                "task_category",
                "end_user",
                "requester_role",
              ]);

              const supportingEntries = Object.entries(payload).filter(
                ([k, v]) =>
                  !handledKeys.has(k) && v !== "" && v !== undefined && v !== null
              );

              const metadataEntries: Array<{ key: string; label: string; value: unknown }> = [
                ...(periodDisplay
                  ? [{ key: "period_display", label: "Periode Data", value: periodDisplay }]
                  : []),
                ...supportingEntries.map(([k, v]) => ({
                  key: k,
                  label: getFormPayloadLabel(k),
                  value: v,
                })),
              ];

              const attachments = parseAttachments(ticket.attachment_url, ticket.attachment_name);
              const { heroHeadline, blocks } = splitAdaptiveTicketText(
                goalVal,
                detailNotesVal,
                ticket.title
              );
              const hasDetailBody =
                blocks.length > 0 || Boolean(priorityReasonVal) || attachments.length > 0;

              const itemListTitle =
                dashboardRows.length > 0
                  ? getFormPayloadLabel("dashboard_rows")
                  : formFields.length > 0
                  ? getFormPayloadLabel("form_fields")
                  : getFormPayloadLabel("data_columns");

              const totalItems =
                dashboardRows.length || formFields.length || dataColumns.length;

              return (
                <section className="rounded-2xl overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-sm">
                  {/* Bagian Atas: Pita Pastel Tujuan & Keputusan Utama (Opsi 3) */}
                  {heroHeadline && (
                    <div
                      className={`p-5 sm:p-6 bg-gradient-to-br from-[var(--st-prog-bg)]/80 via-[var(--bg-surface-2)] to-[var(--bg-surface)] space-y-2 ${
                        hasDetailBody || metadataEntries.length > 0 || totalItems > 0
                          ? "border-b border-[var(--border-subtle)]"
                          : ""
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[10px] font-bold uppercase tracking-wider">
                        <Target className="w-3 h-3" />
                        Tujuan &amp; Keputusan Utama
                      </span>
                      <p className="text-lg sm:text-xl font-bold text-[var(--text-main)] leading-snug whitespace-pre-wrap">
                        {heroHeadline}
                      </p>
                    </div>
                  )}

                  {/* Bagian Isi Adaptif: Paragraf / Bullet List + Lampiran */}
                  {hasDetailBody && (
                    <div
                      className={`p-5 sm:p-6 space-y-4 ${
                        metadataEntries.length > 0 || totalItems > 0
                          ? "border-b border-[var(--border-subtle)]"
                          : ""
                      }`}
                    >
                      {priorityReasonVal && (
                        <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed whitespace-pre-wrap">
                          <strong className="text-[var(--text-main)]">Urgensi:</strong>{" "}
                          {priorityReasonVal}
                        </p>
                      )}

                      {blocks.length > 0 && (
                        <div className="space-y-2.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-subtle)]">
                            {heroHeadline ? "Rincian & Catatan" : "Tujuan & Keputusan Utama"}
                          </p>
                          <div className="space-y-3">
                            {blocks.map((block, idx) =>
                              block.type === "list" ? (
                                <ul
                                  key={idx}
                                  className="list-disc pl-5 space-y-2 text-sm text-[var(--text-main)] leading-relaxed"
                                >
                                  {block.items.map((item, itemIdx) => (
                                    <li key={itemIdx} className="whitespace-pre-wrap">
                                      {item}
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p
                                  key={idx}
                                  className="text-sm text-[var(--text-main)] leading-relaxed whitespace-pre-wrap"
                                >
                                  {block.text}
                                </p>
                              )
                            )}
                          </div>
                        </div>
                      )}

                      {attachments.length > 0 && (
                        <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[var(--text-subtle)] mr-1">
                            Lampiran
                          </span>
                          {attachments.map((att, idx) => (
                            <a
                              key={`${att.url}-${idx}`}
                              href={att.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--accent-bright)] hover:border-[var(--accent)] hover:underline transition"
                            >
                              <Paperclip className="w-3.5 h-3.5" />
                              {att.name}
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Bagian Tengah: Strip Metadata dengan Pemisah Vertikal & Horizontal */}
                  {metadataEntries.length > 0 && (
                    <div
                      className={`bg-[var(--border-subtle)] gap-px border-b border-[var(--border-subtle)] grid ${
                        metadataEntries.length === 1
                          ? "grid-cols-1"
                          : metadataEntries.length === 2 || metadataEntries.length === 4
                          ? "grid-cols-1 sm:grid-cols-2"
                          : "grid-cols-1 sm:grid-cols-3"
                      }`}
                    >
                      {metadataEntries.map(({ key, label, value }) => (
                        <div key={key} className="bg-[var(--bg-surface-2)] px-5 py-3.5 space-y-0.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-subtle)]">
                            {label}
                          </p>
                          <p className="text-xs sm:text-sm font-bold text-[var(--text-main)] whitespace-pre-wrap">
                            {Array.isArray(value)
                              ? value
                                  .map((item) =>
                                    typeof item === "object" && item !== null
                                      ? Object.values(item).filter(Boolean).join(" — ")
                                      : String(item)
                                  )
                                  .join(", ")
                              : String(value)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Bagian Bawah: Grid Kartu Bernomor 01, 02, ... */}
                  {totalItems > 0 && (
                    <div className="p-5 sm:p-6 space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xs sm:text-sm font-bold text-[var(--text-main)]">
                          {itemListTitle}
                        </h2>
                        <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface-3)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-muted)]">
                          {totalItems} item
                        </span>
                      </div>

                      {dashboardRows.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {dashboardRows.map((row, idx) => (
                            <div
                              key={idx}
                              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-1.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-xs sm:text-sm font-bold text-[var(--text-main)]">
                                  {row.scope || "-"}
                                </p>
                                <span className="px-2 py-0.5 rounded-md bg-[var(--bg-surface-3)] text-[11px] font-mono font-semibold text-[var(--text-subtle)] shrink-0">
                                  {String(idx + 1).padStart(2, "0")}
                                </span>
                              </div>
                              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                                {row.insight || "-"}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {formFields.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {formFields.map((f, idx) => (
                            <div
                              key={idx}
                              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-1.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-xs sm:text-sm font-bold text-[var(--text-main)]">
                                  {f.name || "-"}
                                </p>
                                <span className="px-2 py-0.5 rounded-md bg-[var(--bg-surface-3)] text-[11px] font-mono font-semibold text-[var(--text-subtle)] shrink-0">
                                  {String(idx + 1).padStart(2, "0")}
                                </span>
                              </div>
                              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                                {[
                                  f.type,
                                  f.required ? `Wajib: ${f.required}` : "",
                                  f.options,
                                  f.validation,
                                ]
                                  .filter(Boolean)
                                  .join(" • ") || "-"}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {dataColumns.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {dataColumns.map((col, idx) => (
                            <div
                              key={idx}
                              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-1.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-xs sm:text-sm font-bold text-[var(--text-main)]">
                                  {col.name || "-"}
                                </p>
                                <span className="px-2 py-0.5 rounded-md bg-[var(--bg-surface-3)] text-[11px] font-mono font-semibold text-[var(--text-subtle)] shrink-0">
                                  {String(idx + 1).padStart(2, "0")}
                                </span>
                              </div>
                              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                                {col.note || "-"}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              );
            })()}

            <section className="bg-[var(--bg-surface)] border border-[var(--sec-amber-border)] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-[var(--sec-amber-solid)] text-[var(--sec-amber-ink)] inline-flex items-center justify-center shrink-0 shadow-sm">
                    <Lightbulb className="w-3.5 h-3.5" />
                  </span>
                  <h2 className="text-sm font-bold tracking-[-0.01em] text-[var(--text-main)]">
                    Reminder Pengerjaan
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {ticket.source_type === "INTERNAL_TASK" && ticket.status === "REVISION" && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={completeUpdate}
                      className="px-3.5 py-1.5 rounded-xl bg-[var(--st-done-bg)] border border-[var(--st-done-border)] text-xs font-semibold text-[var(--st-done-text)] hover:brightness-110"
                    >
                      Selesai (Update / Maintenance) ✓
                    </button>
                  )}

                  {reminderMode === "VIEW" && (
                    <>
                      <button
                        type="button"
                        onClick={openAddReminder}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)] transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Tambah
                      </button>
                      {workTasks.length > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={openBulkEditReminders}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)] transition"
                          >
                            <Pencil className="w-3.5 h-3.5 text-[var(--accent-bright)]" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={openDeleteReminders}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] text-xs font-semibold text-[var(--st-rev-text)] hover:brightness-95 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
                          </button>
                        </>
                      )}
                    </>
                  )}

                  {reminderMode === "ADD" && (
                    <button
                      type="button"
                      disabled={savingReminders}
                      onClick={cancelReminderMode}
                      className="px-3 py-1.5 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)]"
                    >
                      Batal
                    </button>
                  )}

                  {reminderMode === "EDIT" && (
                    <>
                      <button
                        type="button"
                        disabled={savingReminders}
                        onClick={cancelReminderMode}
                        className="px-3 py-1.5 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)]"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={savingReminders}
                        onClick={handleSaveBulkEditReminders}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--st-done-bg)] border border-[var(--st-done-border)] text-xs font-semibold text-[var(--st-done-text)] hover:brightness-110 disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {savingReminders ? "Menyimpan..." : "Simpan"}
                      </button>
                    </>
                  )}

                  {reminderMode === "DELETE" && (
                    <>
                      <button
                        type="button"
                        disabled={savingReminders}
                        onClick={cancelReminderMode}
                        className="px-3 py-1.5 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)]"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={savingReminders || selectedDeleteTaskIds.size === 0}
                        onClick={handleConfirmDeleteReminders}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--cta-reject-bg)] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-45"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {savingReminders
                          ? "Menghapus..."
                          : `Hapus (${selectedDeleteTaskIds.size})`}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {reminderMode === "ADD" && (
                <form
                  onSubmit={handleAddTask}
                  className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-2)] p-3 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      ref={newTaskInputRef}
                      type="text"
                      autoFocus
                      aria-label="Tambah reminder pengerjaan"
                      value={newTaskTitle}
                      onChange={(e) => {
                        setNewTaskTitle(e.target.value);
                        if (newTaskError) setNewTaskError("");
                      }}
                      placeholder="Tulis catatan / reminder baru..."
                      className="flex-1 min-w-0 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs sm:text-sm text-[var(--text-main)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={savingReminders}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 disabled:opacity-50 shrink-0"
                    >
                      {savingReminders ? "Menyimpan..." : "Simpan"}
                    </button>
                  </div>
                  {newTaskError && (
                    <p role="alert" className="text-[11px] font-medium text-[var(--text-danger)]">
                      {newTaskError}
                    </p>
                  )}
                </form>
              )}

              {reminderMode === "DELETE" && workTasks.length > 0 && (
                <p className="text-xs text-[var(--st-rev-text)]">
                  Klik card reminder yang ingin dihapus, lalu tekan tombol <strong>Hapus</strong> di kanan atas.
                </p>
              )}

              {reminderError && (
                <p role="alert" className="text-xs font-medium text-[var(--text-danger)]">
                  {reminderError}
                </p>
              )}

              {workTasks.length === 0 ? (
                <p className="py-2 text-xs text-[var(--text-muted)]">Belum ada reminder pengerjaan.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {workTasks.map((w, idx) => {
                    const isOddLast =
                      workTasks.length % 2 === 1 && idx === workTasks.length - 1;
                    const spanClass = isOddLast ? "sm:col-span-2" : "";

                    if (reminderMode === "EDIT") {
                      return (
                        <div
                          key={w.task_id}
                          className={`rounded-xl border border-[var(--sec-amber-border)] bg-[var(--bg-surface)] p-3.5 shadow-sm focus-within:ring-2 focus-within:ring-[var(--sec-amber-solid)]/35 focus-within:border-[var(--sec-amber-solid)] transition ${spanClass}`}
                        >
                          <textarea
                            ref={autoResizeTextarea}
                            rows={1}
                            aria-label={`Edit reminder ${idx + 1}`}
                            value={reminderDrafts[w.task_id] ?? ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              setReminderDrafts((prev) => ({ ...prev, [w.task_id]: val }));
                              if (reminderError) setReminderError("");
                              autoResizeTextarea(e.currentTarget);
                            }}
                            className="block w-full bg-transparent text-xs sm:text-sm text-[var(--text-main)] leading-relaxed focus:outline-none resize-none overflow-hidden"
                          />
                        </div>
                      );
                    }

                    if (reminderMode === "DELETE") {
                      const selected = selectedDeleteTaskIds.has(w.task_id);
                      return (
                        <button
                          key={w.task_id}
                          type="button"
                          onClick={() => toggleDeleteTaskId(w.task_id)}
                          aria-pressed={selected}
                          className={`relative text-left rounded-xl border p-3.5 transition cursor-pointer ${spanClass} ${
                            selected
                              ? "border-[var(--st-rev-border)] bg-[var(--st-rev-bg)] ring-2 ring-[var(--cta-reject-bg)]/40"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface-2)] hover:border-[var(--st-rev-border)]"
                          }`}
                        >
                          <p className="text-xs sm:text-sm text-[var(--text-main)] leading-relaxed pr-7">
                            {w.title}
                          </p>
                          <span
                            className={`absolute top-3 right-3 w-5 h-5 rounded-md border flex items-center justify-center ${
                              selected
                                ? "bg-[var(--cta-reject-bg)] border-[var(--cta-reject-bg)] text-white"
                                : "bg-[var(--bg-surface)] border-[var(--border-strong)] text-transparent"
                            }`}
                          >
                            <Check className="w-3 h-3" />
                          </span>
                        </button>
                      );
                    }

                    return (
                      <div
                        key={w.task_id}
                        className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] p-3.5 ${spanClass}`}
                      >
                        <p className="text-xs sm:text-sm text-[var(--text-main)] leading-relaxed">
                          {w.title}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {(ticket.status === "IN_PROGRESS" || ticket.status === "REVISION") &&
              ticket.source_type === "UNIT_REQUEST" && (
                <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[0_10px_28px_-14px_rgba(10,25,49,0.16)]">
                  <div
                    className="rounded-t-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 text-white"
                    style={{
                      background: "linear-gradient(135deg, #1a3d63 0%, #0f2947 100%)",
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-xl bg-white/10 text-white inline-flex items-center justify-center shrink-0">
                        <Send className="w-3.5 h-3.5" />
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm sm:text-base font-bold tracking-[-0.015em] text-white">
                          Kirim ke Review UAT
                        </h2>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/15 border border-white/15 text-white">
                          Siklus ke-{ticket.current_uat_cycle + 1}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={loadUatTemplate}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Muat template
                    </button>
                  </div>

                  <form onSubmit={handleSubmitUat}>
                    <div className="grid grid-cols-1 md:grid-cols-12 md:divide-x divide-[var(--border-subtle)]">
                      {/* Kolom Kiri: Tautan Hasil */}
                      <div className="md:col-span-5 p-5 bg-[var(--bg-surface-2)] space-y-4">
                        <h3 className="text-xs sm:text-sm font-semibold tracking-[-0.01em] text-[var(--text-main)] pb-3 border-b border-[var(--border-subtle)]">
                          Tautan Hasil
                        </h3>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="uat-qurl"
                            className="block text-xs font-semibold text-[var(--text-main)]"
                          >
                            Query
                          </label>
                          <MultiLinkInput
                            id="uat-qurl"
                            value={uatQueryUrl}
                            onChange={setUatQueryUrl}
                            placeholder="Masukkan link query / dataset..."
                            icon={<Database className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" />}
                          />
                        </div>

                        <div className="pt-4 border-t border-[var(--border-subtle)] space-y-1.5">
                          <label
                            htmlFor="uat-durl"
                            className="block text-xs font-semibold text-[var(--text-main)]"
                          >
                            Output
                          </label>
                          <MultiLinkInput
                            id="uat-durl"
                            value={uatOutputUrl}
                            onChange={setUatOutputUrl}
                            placeholder="Masukkan link hasil / output..."
                            icon={<ExternalLink className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" />}
                          />
                        </div>
                      </div>

                      {/* Kolom Kanan: Checklist Pemohon */}
                      <div className="md:col-span-7 p-5 bg-[var(--bg-surface)] space-y-2 border-t md:border-t-0 border-[var(--border-subtle)]">
                        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
                          <h3 className="text-xs sm:text-sm font-semibold tracking-[-0.01em] text-[var(--text-main)]">
                            Checklist Pemohon
                          </h3>
                          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                            {uatCriteria.length} poin
                          </span>
                        </div>

                        <div className="divide-y divide-[var(--border-subtle)]">
                          {uatCriteria.length === 0 ? (
                            <p className="py-2.5 text-xs text-[var(--text-muted)]">
                              Belum ada poin checklist UAT. Tambah di bawah atau klik Muat template.
                            </p>
                          ) : (
                            uatCriteria.map((criterion, idx) => (
                              <div
                                key={idx}
                                className="group flex items-center gap-2.5 py-2.5 px-1 rounded-lg transition-colors"
                              >
                                <CheckCircle2 className="w-4 h-4 text-[var(--accent-bright)] shrink-0" />
                                <input
                                  type="text"
                                  aria-label={`Poin checklist UAT ${idx + 1}`}
                                  value={criterion}
                                  onChange={(e) => handleUpdateUatCriterion(idx, e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") e.preventDefault();
                                  }}
                                  className="flex-1 bg-transparent text-xs sm:text-sm text-[var(--text-main)] rounded-md px-1 py-0.5 focus:outline-none focus:bg-[var(--bg-surface-2)] min-w-0"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRemoveUatCriterion(idx)}
                                  aria-label={`Hapus poin UAT ${idx + 1}`}
                                  className="min-w-8 min-h-8 inline-flex items-center justify-center rounded-lg text-[var(--text-subtle)] hover:text-[var(--text-danger)] sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))
                          )}

                          <div className="pt-2.5 px-1 space-y-1.5">
                            <div className="flex items-center gap-2.5">
                              <Plus className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" />
                              <input
                                ref={newUatInputRef}
                                type="text"
                                aria-label="Tambah poin checklist UAT"
                                value={newUatCriterion}
                                onChange={(e) => {
                                  setNewUatCriterion(e.target.value);
                                  if (newUatError) setNewUatError("");
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleAddUatCriterion();
                                  }
                                }}
                                placeholder="Tambah poin checklist UAT baru (tekan Enter)..."
                                className="flex-1 bg-transparent text-xs text-[var(--text-main)] placeholder:text-[var(--text-subtle)] focus:outline-none min-w-0"
                              />
                              <button
                                type="button"
                                onClick={handleAddUatCriterion}
                                className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)] shrink-0"
                              >
                                Tambah
                              </button>
                            </div>
                            {newUatError && (
                              <p role="alert" className="text-[11px] font-medium text-[var(--text-danger)] pl-6">
                                {newUatError}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-b-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-surface-2)] border-t border-[var(--border-subtle)]">
                      <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                        <span className="w-2 h-2 rounded-full bg-[var(--accent-bright)] shrink-0" />
                        <span>{uatCriteria.length} poin uji siap dikirim</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {ticket.status === "REVISION" && (
                          <div className="relative" ref={uatMoreMenuRef}>
                            <button
                              type="button"
                              aria-label="Opsi lainnya"
                              aria-expanded={showUatMoreMenu}
                              disabled={busyAction}
                              onClick={() => setShowUatMoreMenu((v) => !v)}
                              className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-main)] hover:border-[var(--accent)]"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                            {showUatMoreMenu && (
                              <div className="absolute right-0 bottom-full mb-2 z-20 min-w-[220px] rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-lg p-1.5">
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => {
                                    setShowUatMoreMenu(false);
                                    completeUpdate();
                                  }}
                                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--st-done-bg)] hover:text-[var(--st-done-text)] transition-colors flex items-center justify-between gap-2"
                                >
                                  <span>Selesai (Update / Maintenance)</span>
                                  <Check className="w-3.5 h-3.5 shrink-0" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={busyAction}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 shadow-sm disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Kirim ke Review UAT
                        </button>
                      </div>
                    </div>
                  </form>
                </section>
              )}

            {activeUatItems.length > 0 && (
              <section className="bg-[var(--bg-surface)] border border-[var(--sec-emerald-border)] rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-[var(--sec-emerald-solid)] text-[var(--sec-emerald-ink)] inline-flex items-center justify-center shrink-0 shadow-sm">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </span>
                  <h2 className="text-sm font-bold text-[var(--text-main)]">
                    Status Checklist UAT (Siklus ke-{ticket.current_uat_cycle})
                  </h2>
                </div>
                <div className="space-y-2">
                  {activeUatItems.map((u) => {
                    const displayStatus =
                      ticket.status === "UAT_REVIEW" && !u.checked_at ? "PENDING" : u.status;
                    return (
                      <div
                        key={u.item_id}
                        className="flex items-center justify-between gap-3 bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2 text-xs"
                      >
                        <span>
                          {u.order_no}. {u.criterion}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-semibold ${
                            displayStatus === "PASS"
                              ? "bg-[var(--st-done-bg)] text-[var(--st-done-text)]"
                              : displayStatus === "FAIL"
                              ? "bg-[var(--st-rev-bg)] text-[var(--st-rev-text)]"
                              : "bg-[var(--bg-surface)] text-[var(--text-muted)]"
                          }`}
                        >
                          {displayStatus}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

          </div>

          <aside className="space-y-5">
            {ticket.status === "UAT_REVIEW" && (
              <section className="bg-[var(--st-uat-bg)] border border-[var(--st-uat-border)] rounded-2xl p-5 space-y-3">
                <div>
                  <h2 className="text-sm font-bold text-[var(--st-uat-text)]">
                    Menunggu Review UAT (Siklus ke-{ticket.current_uat_cycle})
                  </h2>
                  <p className="text-xs text-[var(--st-uat-text)]/85 mt-0.5">
                    Kirimkan link UAT pribadi di bawah ini ke {ticket.requester_name} (
                    {ticket.requester_wa || "No. WA kosong"}).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={copyUatLink}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)]"
                  >
                    {copiedUat ? (
                      <Check className="w-3.5 h-3.5 text-[var(--text-success)]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedUat ? "Tersalin" : "Salin Link UAT"}
                  </button>
                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Kirim WA UAT
                    </a>
                  )}
                  <div className="relative ml-auto" ref={uatApproveMenuRef}>
                    <button
                      type="button"
                      aria-label="Opsi UAT lainnya"
                      aria-expanded={showUatApproveMenu}
                      disabled={busyAction}
                      onClick={() => setShowUatApproveMenu((v) => !v)}
                      className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-main)] hover:border-[var(--accent)]"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                    {showUatApproveMenu && (
                      <div className="absolute right-0 top-full mt-2 z-20 min-w-[190px] rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-lg p-1.5">
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => {
                            setShowUatApproveMenu(false);
                            approveUatByDto();
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--st-done-bg)] hover:text-[var(--st-done-text)] transition-colors flex items-center justify-between gap-2"
                        >
                          <span>Setujui &amp; Selesai</span>
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}

            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-bold text-[var(--text-main)]">
                {ticket.status === "REJECTED"
                  ? "Info Penolakan & Pemohon"
                  : ticket.status === "ON_HOLD"
                    ? "Info Penundaan & Pemohon"
                    : "PIC & Info Pemohon"}
              </h2>

              {ticket.status === "REJECTED" ? (
                (() => {
                  const rejLog = [...logs].reverse().find((l) => l.action === "REJECT_TICKET");
                  return (
                    <div className="bg-[var(--st-rej-bg)] border border-[var(--st-rej-border)] rounded-xl p-3.5 space-y-3">
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-[var(--st-rej-text)]">
                          Request Ditolak
                        </p>
                        <p className="text-xs text-[var(--st-rej-text)]">
                          {rejLog?.note || "Request tidak dapat dilanjutkan."}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={handleReopenRequest}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Buka Kembali ke Verifikasi
                      </button>
                    </div>
                  );
                })()
              ) : ticket.status === "ON_HOLD" ? (
                (() => {
                  const holdLog = [...logs].reverse().find((l) => l.action === "HOLD_TICKET");
                  return (
                    <div className="bg-[var(--st-hold-bg)] border border-[var(--st-hold-border)] rounded-xl p-3.5 space-y-3">
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-[var(--st-hold-text)]">
                          Request Sedang Ditunda
                        </p>
                        <p className="text-xs text-[var(--st-hold-text)]">
                          {holdLog?.note || "Menunggu tindak lanjut dari tim DTO."}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => setVerifyState({ open: true, mode: "REJECT" })}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--st-rej-bg)] border border-[var(--st-rej-border)] text-xs font-semibold text-[var(--st-rej-text)]"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Tolak
                        </button>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => setVerifyState({ open: true, mode: "WORK" })}
                          className="flex-1 px-3 py-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110"
                        >
                          Lanjutkan Dikerjakan →
                        </button>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div>
                  <label htmlFor="m-pic" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                    PIC Tim DTO
                  </label>
                  <ModernSelect
                    id="m-pic"
                    disabled={savingPic}
                    value={ticket.executor_nik}
                    onChange={(val) => handleChangePic(val)}
                    options={[
                      { value: "", label: "-- Belum ditentukan --" },
                      ...allUsers.map((u) => ({
                        value: u.nik,
                        label: `${u.name} (${u.nik})`,
                      })),
                    ]}
                  />
                </div>
              )}

              <div className="pt-3.5 border-t border-[var(--border-subtle)] text-xs space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--text-subtle)]">Pemohon</span>
                  <strong className="text-[var(--text-main)] text-right">{ticket.requester_name}</strong>
                </div>
                {String(ticket.form_payload?.requester_role ?? "").trim() && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[var(--text-subtle)]">Jabatan</span>
                    <span className="font-medium text-[var(--text-main)] text-right">
                      {String(ticket.form_payload?.requester_role).trim()}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--text-subtle)]">No. WhatsApp</span>
                  <span className="font-mono font-medium text-[var(--text-main)] text-right">
                    {ticket.requester_wa || "-"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--text-subtle)]">Riwayat</span>
                  <span className="font-medium text-[var(--text-main)] text-right">
                    Revisi: {ticket.revision_count}x • Siklus UAT: {ticket.current_uat_cycle}
                  </span>
                </div>
              </div>
            </section>

            <section className="bg-[var(--bg-surface)] border border-[var(--sec-violet-border)] rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-[var(--sec-violet-solid)] text-[var(--sec-violet-ink)] inline-flex items-center justify-center shrink-0 shadow-sm">
                  <Clock className="w-3.5 h-3.5" />
                </span>
                <h2 className="text-sm font-bold text-[var(--text-main)]">Timeline Kegiatan</h2>
              </div>

              {Array.from(new Set(uatItems.map((u) => u.uat_cycle)))
                .sort((a, b) => b - a)
                .map((cycle) => {
                  const items = uatItems.filter((u) => u.uat_cycle === cycle);
                  const revLog = logs.find(
                    (l) =>
                      l.action === "UAT_REVISION" &&
                      (l.note || "").length > 0 &&
                      logs.some(
                        (s) =>
                          s.action === "SUBMIT_UAT" &&
                          s.note.includes(`UAT ke-${cycle}`) &&
                          s.created_at <= l.created_at
                      )
                  );
                  const appLog = logs.find(
                    (l) => l.action === "UAT_APPROVE" && l.note.includes(`UAT ke-${cycle}`)
                  );
                  return (
                    <div
                      key={cycle}
                      className="rounded-xl bg-[var(--bg-surface-3)] border border-[var(--border-strong)] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--text-main)]">
                          Siklus UAT #{cycle}
                        </span>
                        {appLog ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--st-done-bg)] text-[var(--st-done-text)]">
                            Disetujui
                          </span>
                        ) : revLog ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--st-rev-bg)] text-[var(--st-rev-text)]">
                            Revisi
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--st-uat-bg)] text-[var(--st-uat-text)]">
                            Menunggu / Aktif
                          </span>
                        )}
                      </div>

                      <ul className="space-y-2 text-xs">
                        {items.map((u) => {
                          const itemStatus =
                            cycle === ticket.current_uat_cycle &&
                            ticket.status === "UAT_REVIEW" &&
                            !u.checked_at
                              ? "PENDING"
                              : u.status;
                          return (
                            <li key={u.item_id} className="space-y-0.5">
                              <div className="flex items-center justify-between gap-2.5">
                                <span className="text-[var(--text-main)]">
                                  {u.order_no}. {u.criterion}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                                    itemStatus === "PASS"
                                      ? "bg-[var(--st-done-bg)] text-[var(--st-done-text)]"
                                      : itemStatus === "FAIL"
                                      ? "bg-[var(--st-rev-bg)] text-[var(--st-rev-text)]"
                                      : "bg-[var(--bg-surface)] text-[var(--text-muted)]"
                                  }`}
                                >
                                  {itemStatus}
                                </span>
                              </div>
                              {u.reviewer_note && (
                                <p className="text-[11px] text-[var(--text-danger)] pl-3">
                                  Catatan: {u.reviewer_note}
                                </p>
                              )}
                            </li>
                          );
                        })}
                      </ul>

                      {revLog && (
                        <div className="pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-danger)]">
                          <strong>Catatan Revisi:</strong> {revLog.note}
                        </div>
                      )}
                    </div>
                  );
                })}

              {logs.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">Belum ada aktivitas tercatat.</p>
              ) : (
                <ol className="relative border-l border-[var(--sec-violet-border)] ml-2 space-y-3 pl-4">
                  {[...logs].reverse().map((l) => (
                    <li key={l.log_id} className="relative text-xs">
                      <span className="w-2 h-2 rounded-full bg-[var(--sec-violet-solid)] absolute -left-[21px] top-1.5" />
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-semibold text-[var(--text-main)]">{l.actor_name}</p>
                        <span
                          title={new Date(l.created_at).toLocaleString("id-ID")}
                          className="text-[10px] font-mono text-[var(--text-subtle)] shrink-0"
                        >
                          {formatShortTimestampId(l.created_at)}
                        </span>
                      </div>
                      <p className="text-[var(--text-muted)] mt-0.5 leading-snug">
                        {l.note || l.action}
                      </p>
                    </li>
                  ))}
                </ol>
              )}

              {(() => {
                const metrics = computeTicketResponseTimes(ticket, logs);
                const doneMetrics = metrics.filter(
                  (m) => m.status === "DONE" && m.durationMs !== null
                );
                const totalDoneMs = doneMetrics.reduce(
                  (acc, m) => acc + (m.durationMs ?? 0),
                  0
                );

                return (
                  <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Respon Time
                      </p>
                      {doneMetrics.length > 0 && (
                        <span className="text-[11px] font-mono font-bold text-[var(--accent-bright)]">
                          Total {formatDurationId(totalDoneMs)}
                        </span>
                      )}
                    </div>

                    <div className="space-y-3">
                      {metrics.map((metric, idx) => {
                        const isLast = idx === metrics.length - 1;
                        const isDone = metric.status === "DONE";
                        const isActive = metric.status === "PENDING" && Boolean(metric.startAt);
                        const startLabel = formatShortTimestampId(metric.startAt);
                        const endLabel = formatShortTimestampId(metric.endAt);
                        const subline =
                          isDone && startLabel && endLabel
                            ? `${startLabel} → ${endLabel}${metric.note ? ` • ${metric.note}` : ""}`
                            : metric.note || "";

                        return (
                          <div
                            key={metric.key}
                            className={`relative flex items-start gap-3 ${
                              !isDone && !isActive ? "opacity-60" : ""
                            }`}
                          >
                            {!isLast && (
                              <span
                                aria-hidden="true"
                                className="absolute left-[9.5px] top-6 -bottom-2.5 w-px bg-[var(--border-subtle)]"
                              />
                            )}

                            <div className="pt-0.5 z-10 shrink-0">
                              {isDone ? (
                                <span className="w-5 h-5 rounded-full bg-[var(--sec-emerald-solid)] text-[var(--sec-emerald-ink)] flex items-center justify-center shadow-sm">
                                  <Check className="w-3 h-3 stroke-[3]" />
                                </span>
                              ) : isActive ? (
                                <span className="w-5 h-5 rounded-full bg-[var(--st-prog-bg)] border border-[var(--st-prog-border)] flex items-center justify-center">
                                  <span className="w-2 h-2 rounded-full bg-[var(--st-prog-dot)]" />
                                </span>
                              ) : (
                                <span className="w-5 h-5 rounded-full bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] flex items-center justify-center">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-subtle)]/50" />
                                </span>
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-[var(--text-main)]">
                                  {metric.label}
                                </span>
                                <span
                                  className={
                                    isDone
                                      ? "px-2 py-0.5 rounded-md bg-[var(--sec-emerald-solid)] text-[var(--sec-emerald-ink)] font-mono text-[11px] font-bold shrink-0 shadow-sm"
                                      : isActive
                                      ? "px-2 py-0.5 rounded-md bg-[var(--st-prog-bg)] border border-[var(--st-prog-border)] text-[var(--st-prog-text)] text-[11px] font-semibold shrink-0"
                                      : "text-[11px] font-mono text-[var(--text-subtle)] shrink-0"
                                  }
                                >
                                  {metric.durationText}
                                </span>
                              </div>
                              {subline && (
                                <p className="text-[10px] font-mono text-[var(--text-subtle)] mt-0.5">
                                  {subline}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </section>
          </aside>
        </div>
      </div>

      {/* Modal Update / Maintenance */}
      {ticket.status === "DONE" && showUpdateForm && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowUpdateForm(false);
          }}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            ref={updateDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-update-title"
            className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-2xl max-w-xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto focus:outline-none shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="modal-update-title" className="text-base font-bold text-[var(--text-main)]">
                Update / Maintenance
              </h2>
              <button
                type="button"
                aria-label="Tutup popup update"
                onClick={() => setShowUpdateForm(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveUpdateRecap} className="space-y-3">
              <div>
                <label htmlFor="update_month" className="block text-xs text-[var(--text-muted)] mb-1">
                  Bulan Rekapan
                </label>
                <input
                  id="update_month"
                  value={updateMonth}
                  onChange={(e) => setUpdateMonth(e.target.value)}
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="update_query_url" className="block text-xs text-[var(--text-muted)] mb-1">
                    Link Query (jika berubah)
                  </label>
                  <MultiLinkInput
                    id="update_query_url"
                    value={uatQueryUrl}
                    onChange={setUatQueryUrl}
                    placeholder="Masukkan link query / dataset..."
                  />
                </div>
                <div>
                  <label htmlFor="update_output_url" className="block text-xs text-[var(--text-muted)] mb-1">
                    Link Output (jika berubah)
                  </label>
                  <MultiLinkInput
                    id="update_output_url"
                    value={uatOutputUrl}
                    onChange={setUatOutputUrl}
                    placeholder="Masukkan link hasil / output..."
                  />
                </div>
              </div>
              <div>
                <label htmlFor="update_desc" className="block text-xs text-[var(--text-muted)] mb-1">
                  Keterangan Update / Maintenance *
                </label>
                <textarea
                  id="update_desc"
                  required
                  rows={3}
                  value={updateDesc}
                  onChange={(e) => setUpdateDesc(e.target.value)}
                  placeholder="Jelaskan update / maintenance yang dilakukan..."
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-[var(--text-main)]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowUpdateForm(false)}
                  className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-muted)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 disabled:opacity-50"
                >
                  Simpan Update ke Rekapan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Minta Revisi */}
      {ticket.status === "DONE" && showReopenForm && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowReopenForm(false);
          }}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            ref={reopenDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-reopen-title"
            className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-2xl max-w-md w-full p-5 space-y-4 focus:outline-none shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="modal-reopen-title" className="text-base font-bold text-[var(--text-main)]">
                Minta Revisi
              </h2>
              <button
                type="button"
                aria-label="Tutup popup revisi"
                onClick={() => setShowReopenForm(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label htmlFor="reopen_note" className="block text-xs text-[var(--text-muted)] mb-1">
                  Catatan Revisi *
                </label>
                <textarea
                  id="reopen_note"
                  rows={3}
                  value={reopenNote}
                  onChange={(e) => setReopenNote(e.target.value)}
                  placeholder="Tuliskan catatan revisi..."
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-[var(--text-main)]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowReopenForm(false)}
                  className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-muted)]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={reopenToRevision}
                  className="px-4 py-2 rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] text-[var(--st-rev-text)] text-xs font-semibold hover:brightness-110 disabled:opacity-50"
                >
                  Kembalikan ke Status Revisi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Tambah ke Rekapan setelah Selesai */}
      <AddToRecapConfirmModal
        open={recapConfirm.open}
        ticketId={ticket.ticket_id}
        ticketTitle={ticket.title}
        isMaintenance={recapConfirm.isMaintenance}
        onLater={() => setRecapConfirm({ open: false, isMaintenance: false })}
        onConfirm={() => {
          const isM = recapConfirm.isMaintenance;
          setRecapConfirm({ open: false, isMaintenance: false });
          openAddToRecapModal(isM);
        }}
      />

      {/* Modal Tambah ke Rekapan */}
      <RecapFormModal
        open={recapModalOpen}
        onClose={() => setRecapModalOpen(false)}
        formState={recapFormState}
        setFormState={setRecapFormState}
        onSubmit={handleSaveRecapModal}
        saving={savingRecap}
        formError={recapFormError}
        masterOptions={masterOptions}
        users={users}
      />

      {/* Modal Edit Isi Request */}
      <EditRequestModal
        open={editRequestOpen}
        ticket={ticket}
        onClose={() => setEditRequestOpen(false)}
        onSaved={async () => {
          await Promise.all([loadDetail(), reloadWorkspace()]);
          notify("Isi request diperbarui.");
        }}
      />

      {/* Modal Verifikasi Backlog (Sprint/Projek, Tunda, Tolak) */}
      <VerifyTicketModal
        open={verifyState.open}
        mode={verifyState.mode}
        ticket={ticket}
        users={users}
        currentUserNik={user.nik}
        onClose={() => setVerifyState((prev) => ({ ...prev, open: false }))}
        onDone={async () => {
          await Promise.all([loadDetail(), reloadWorkspace()]);
          notify("Status verifikasi tiket diperbarui.");
        }}
      />

      {/* Modal Konfirmasi Hapus Request */}
      {deleteConfirmOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !deletingTicket) setDeleteConfirmOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            ref={deleteDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-delete-ticket-title"
            className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-2xl max-w-md w-full p-5 space-y-4 focus:outline-none shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="modal-delete-ticket-title" className="text-base font-bold text-[var(--text-main)]">
                  Hapus Request {ticket.ticket_id}?
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Request <strong>{ticket.title}</strong> beserta checklist reminder dan UAT terkait akan dihapus permanen.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup konfirmasi hapus"
                disabled={deletingTicket}
                onClick={() => setDeleteConfirmOpen(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingTicket}
                onClick={() => setDeleteConfirmOpen(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingTicket}
                onClick={handleDeleteTicket}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--st-rev-dot)] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deletingTicket ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold shadow-lg"
        >
          {toast}
        </div>
      )}
    </DtoShell>
  );
}
