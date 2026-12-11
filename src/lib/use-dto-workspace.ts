"use client";

import { useCallback, useEffect, useState } from "react";
import type { PublicDtoUser, TicketDetail, TicketSummary } from "@/types/domain";

export interface WorkspaceState {
  loading: boolean;
  error: string;
  user: PublicDtoUser | null;
  users: PublicDtoUser[];
  tickets: TicketSummary[];
  reload: () => Promise<void>;
}

interface CachedWorkspace {
  user: PublicDtoUser | null;
  users: PublicDtoUser[];
  tickets: TicketSummary[];
}

let cachedWorkspace: CachedWorkspace | null = null;
const cachedTicketDetails = new Map<string, TicketDetail>();

export function getCachedTicketDetail(ticketId: string): TicketDetail | null {
  return cachedTicketDetails.get(ticketId) ?? null;
}

export function setCachedTicketDetail(ticketId: string, detail: TicketDetail): void {
  cachedTicketDetails.set(ticketId, detail);
}

export function clearDtoWorkspaceCache() {
  cachedWorkspace = null;
  cachedTicketDetails.clear();
}

export function useDtoWorkspace(): WorkspaceState {
  const [loading, setLoading] = useState(() => !cachedWorkspace);
  const [error, setError] = useState("");
  const [user, setUser] = useState<PublicDtoUser | null>(() => cachedWorkspace?.user ?? null);
  const [users, setUsers] = useState<PublicDtoUser[]>(() => cachedWorkspace?.users ?? []);
  const [tickets, setTickets] = useState<TicketSummary[]>(() => cachedWorkspace?.tickets ?? []);

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/dto/tickets", { cache: "no-store" });
      if (res.status === 401) {
        cachedWorkspace = null;
        window.location.href = "/dto/login";
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal memuat workspace.");
        return;
      }
      const nextTickets: TicketSummary[] = json.tickets ?? [];
      const nextUsers: PublicDtoUser[] = json.users ?? [];
      const sessionNik = json.session?.nik;
      const found = nextUsers.find((u: PublicDtoUser) => u.nik === sessionNik);
      const nextUser: PublicDtoUser | null = found ?? json.session ?? null;

      cachedWorkspace = { user: nextUser, users: nextUsers, tickets: nextTickets };
      setTickets(nextTickets);
      setUsers(nextUsers);
      setUser(nextUser);
    } catch {
      setError("Koneksi bermasalah.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    const handleSync = () => {
      reload();
    };
    window.addEventListener("dto:sync-workspace", handleSync);
    return () => {
      window.removeEventListener("dto:sync-workspace", handleSync);
    };
  }, [reload]);

  return { loading, error, user, users, tickets, reload };
}
