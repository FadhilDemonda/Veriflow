"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function DtoRequestsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/dto/verifikasi");
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">
      Mengalihkan ke halaman Verifikasi...
    </div>
  );
}
