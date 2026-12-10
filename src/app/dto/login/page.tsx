"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

function DtoLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dto";

  const [nik, setNik] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nik, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Login gagal.");
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col px-5 py-6">
      <div className="max-w-5xl w-full mx-auto flex justify-end">
        <ThemeToggle />
      </div>

      <div className="flex-1 flex items-center justify-center py-6">
        <div className="max-w-sm w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-7 space-y-6 shadow-sm">
          <div className="space-y-2 text-center">
            <span className="w-11 h-11 rounded-2xl bg-[var(--accent)] text-[var(--accent-ink)] inline-flex items-center justify-center font-bold text-lg mx-auto">
              D
            </span>
            <h1 className="text-xl font-bold text-[var(--text-main)]">Login Workspace Tim DTO</h1>
            <p className="text-xs text-[var(--text-muted)]">
              Masuk menggunakan NIK &amp; password akun Tim DTO.
            </p>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] px-3.5 py-2.5 text-xs text-[var(--st-rev-text)]"
            >
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-nik" className="block text-xs font-medium text-[var(--text-main)] mb-1.5">
                NIK
              </label>
              <input
                id="login-nik"
                type="text"
                required
                value={nik}
                onChange={(e) => setNik(e.target.value)}
                placeholder="cth: 10884"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-subtle)]"
              />
            </div>

            <div>
              <label htmlFor="login-pw" className="block text-xs font-medium text-[var(--text-main)] mb-1.5">
                Password
              </label>
              <input
                id="login-pw"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-subtle)]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold hover:brightness-110 disabled:opacity-50 transition"
            >
              <Lock className="w-4 h-4" />
              {loading ? "Memverifikasi..." : "Masuk ke Ruang DTO"}
            </button>
          </form>

          <div className="pt-3 border-t border-[var(--border-subtle)] text-center space-y-2">
            <p className="text-[11px] text-[var(--text-muted)]">
              Akun demo default: NIK <span className="font-mono font-semibold text-[var(--accent-bright)]">10884</span> /{" "}
              <span className="font-mono font-semibold text-[var(--accent-bright)]">dto123</span>
            </p>
            <Link href="/" className="inline-block text-xs text-[var(--text-muted)] hover:text-[var(--text-main)]">
              ← Kembali ke Form Request Publik
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DtoLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">
          Memuat halaman login...
        </div>
      }
    >
      <DtoLoginForm />
    </Suspense>
  );
}
