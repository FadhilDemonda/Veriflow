"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2, UserPlus, X } from "lucide-react";
import { DtoShell } from "@/components/DtoShell";
import { ModernSelect } from "@/components/ModernSelect";
import { useDialogA11y } from "@/lib/use-dialog-a11y";
import { useDtoWorkspace } from "@/lib/use-dto-workspace";
import { USER_ROLE_LABELS, type PublicDtoUser, type UserRole } from "@/types/domain";

interface UserFormState {
  isEdit: boolean;
  nik: string;
  name: string;
  full_name: string;
  focus: string;
  role: UserRole;
  password: string;
  is_active: boolean;
}

function emptyUserForm(): UserFormState {
  return {
    isEdit: false,
    nik: "",
    name: "",
    full_name: "",
    focus: "",
    role: "EXECUTOR",
    password: "",
    is_active: true,
  };
}

export default function DtoUsersPage() {
  const { loading, user, tickets, reload: reloadWorkspace } = useDtoWorkspace();
  const [allUsers, setAllUsers] = useState<PublicDtoUser[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const userDialogRef = useDialogA11y(modalOpen, () => setModalOpen(false));
  const [form, setForm] = useState<UserFormState>(() => emptyUserForm());
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const loadUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/dto/users", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setAllUsers(json.users ?? []);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">
        Memuat Manajemen Tim DTO...
      </div>
    );
  }

  function openAdd() {
    setErrorMsg("");
    setForm(emptyUserForm());
    setModalOpen(true);
  }

  function openEdit(u: PublicDtoUser) {
    setErrorMsg("");
    setForm({
      isEdit: true,
      nik: u.nik,
      name: u.name,
      full_name: u.full_name,
      focus: u.focus,
      role: u.role,
      password: "",
      is_active: u.is_active,
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setSaving(true);
    try {
      const url = form.isEdit
        ? `/api/dto/users/${encodeURIComponent(form.nik)}`
        : "/api/dto/users";
      const res = await fetch(url, {
        method: form.isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Gagal menyimpan data user.");
        return;
      }
      setModalOpen(false);
      await Promise.all([loadUsers(), reloadWorkspace()]);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(nik: string) {
    const res = await fetch(`/api/dto/users/${encodeURIComponent(nik)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      alert(json.error || "Gagal menghapus user.");
      return;
    }
    await Promise.all([loadUsers(), reloadWorkspace()]);
  }

  return (
    <DtoShell user={user} tickets={tickets} breadcrumb="Tim DTO">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-main)]">Manajemen User Tim DTO</h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Kelola akun anggota Tim DTO (NIK, nama, fokus, jabatan, dan password).
            </p>
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 self-start"
          >
            <UserPlus className="w-4 h-4" />
            Tambah User
          </button>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-sidebar)] border-b border-[var(--sb-border)] text-[var(--sb-text)]">
                  <th className="px-4 py-3 font-semibold">NIK</th>
                  <th className="px-4 py-3 font-semibold">Nama Panggilan</th>
                  <th className="px-4 py-3 font-semibold">Nama Lengkap</th>
                  <th className="px-4 py-3 font-semibold">Fokus</th>
                  <th className="px-4 py-3 font-semibold">Jabatan</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {loadingList ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-[var(--text-muted)]">
                      Memuat daftar user...
                    </td>
                  </tr>
                ) : allUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-[var(--text-muted)]">
                      Belum ada user terdaftar.
                    </td>
                  </tr>
                ) : (
                  allUsers.map((u) => (
                    <tr key={u.nik} className="hover:bg-[var(--bg-surface-2)]/60">
                      <td className="px-4 py-3 font-mono font-bold text-[var(--accent-bright)]">
                        {u.nik}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[var(--text-main)]">{u.name}</td>
                      <td className="px-4 py-3 text-[var(--text-main)]">{u.full_name}</td>
                      <td className="px-4 py-3 text-[var(--text-muted)]">{u.focus || "-"}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-[var(--text-main)]">
                          {USER_ROLE_LABELS[u.role] ?? u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            u.is_active
                              ? "bg-[var(--st-done-bg)] text-[var(--st-done-text)]"
                              : "bg-[var(--st-req-bg)] text-[var(--st-req-text)]"
                          }`}
                        >
                          {u.is_active ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label="Edit user"
                            onClick={() => openEdit(u)}
                            className="p-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-main)] hover:border-[var(--accent)]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {u.nik !== user.nik && (
                            <button
                              type="button"
                              aria-label="Hapus user"
                              onClick={() => handleDelete(u.nik)}
                              className="p-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--st-rev-text)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            ref={userDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-modal-title"
            className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-2xl max-w-md w-full p-5 space-y-4 focus:outline-none shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="user-modal-title" className="text-base font-bold text-[var(--text-main)]">
                {form.isEdit ? `Edit User (${form.nik})` : "Tambah User Tim DTO"}
              </h2>
              <button
                type="button"
                aria-label="Tutup modal user"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] p-3 text-xs text-[var(--st-rev-text)]">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">NIK *</label>
                <input
                  required
                  disabled={form.isEdit}
                  value={form.nik}
                  onChange={(e) => setForm({ ...form, nik: e.target.value })}
                  placeholder="10950"
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)] disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    Nama Panggilan *
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="BUDI"
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">Jabatan</label>
                  <ModernSelect
                    value={form.role}
                    onChange={(val) => setForm({ ...form, role: val as UserRole })}
                    options={[
                      { value: "EXECUTOR", label: "Staff" },
                      { value: "KOORDINATOR", label: "Koordinator" },
                      { value: "MANAJER", label: "Manajer" },
                    ]}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">
                  Nama Lengkap *
                </label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Budi Santoso"
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                />
              </div>

              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">
                  Fokus
                </label>
                <input
                  value={form.focus}
                  onChange={(e) => setForm({ ...form, focus: e.target.value })}
                  placeholder="Data Analyst / Web Developer"
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                />
              </div>

              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">
                  {form.isEdit ? "Password Baru (kosongkan jika tidak diubah)" : "Password *"}
                </label>
                <input
                  type="password"
                  required={!form.isEdit}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Minimal 4 karakter"
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                />
              </div>

              {form.isEdit && (
                <label className="flex items-center gap-2 text-xs text-[var(--text-main)] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  />
                  Akun aktif (bisa login &amp; muncul di pilihan PIC)
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-muted)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DtoShell>
  );
}
