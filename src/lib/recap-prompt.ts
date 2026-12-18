"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getDefaultMonthLabel,
  getTodayDateStr,
  type RecapFormState,
} from "@/components/RecapFormModal";
import { getDefaultRecapWorkTypeForTicket } from "@/lib/form-templates";
import type { RecapEntry, Ticket, TicketSummary } from "@/types/domain";

export const RECAP_UPDATED_EVENT = "dto:recap-updated";

let cachedIds: Set<string> | null = null;
let inFlightPromise: Promise<Set<string>> | null = null;

/**
 * Clears the module-level recapped ticket IDs cache and any in-flight request.
 */
export function clearRecappedTicketIdsCache(): void {
  cachedIds = null;
  inFlightPromise = null;
}

/**
 * Invalidates cache and notifies mounted listeners to refresh recapped ticket IDs.
 */
export function broadcastRecapUpdated(): void {
  clearRecappedTicketIdsCache();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(RECAP_UPDATED_EVENT));
  }
}

/**
 * Returns DONE tickets assigned to `userNik` that have not yet been recorded in Rekapan DTO.
 */
export function getUnrecappedDoneTicketsForUser(
  tickets: TicketSummary[],
  recappedTicketIds: Set<string>,
  userNik?: string
): TicketSummary[] {
  const cleanNik = (userNik ?? "").trim();
  if (!cleanNik) return [];
  return tickets.filter(
    (t) =>
      t.status === "DONE" &&
      (t.executor_nik ?? "").trim() === cleanNik &&
      !recappedTicketIds.has(t.ticket_id)
  );
}

/**
 * Resolves the preferred maintenance work type from master options, falling back to "UPDATE / MAINTENANCE".
 */
export function resolveMaintenanceWorkType(jenisKegiatanOptions?: string[]): string {
  const list = jenisKegiatanOptions ?? [];
  const exact = list.find((opt) => opt.trim().toUpperCase() === "MAINTENANCE/ UPDATE (DATA ANALIS)");
  if (exact) return exact;
  const matched = list.find((opt) => /maintenance/i.test(opt));
  return matched ?? "UPDATE / MAINTENANCE";
}

/**
 * Builds pre-filled RecapFormState from a ticket, supporting normal and maintenance completions.
 */
export function buildRecapFormStateFromTicket(
  ticket: Pick<
    Ticket,
    | "ticket_id"
    | "period_month"
    | "work_scope"
    | "unit"
    | "form_type"
    | "work_type"
    | "title"
    | "description"
    | "pillar"
    | "platform"
    | "analytics_type"
    | "query_doc_url"
    | "deliverable_url"
    | "executor_nik"
    | "date_str"
  >,
  options: {
    fallbackNik?: string;
    jenisKegiatanOptions?: string[];
    isMaintenance?: boolean;
  } = {}
): RecapFormState {
  const isMaintenance = Boolean(options.isMaintenance);
  const workType = isMaintenance
    ? resolveMaintenanceWorkType(options.jenisKegiatanOptions)
    : getDefaultRecapWorkTypeForTicket(
        ticket.form_type,
        ticket.work_type,
        options.jenisKegiatanOptions
      );

  return {
    source_ticket_id: ticket.ticket_id,
    period_month: isMaintenance
      ? getDefaultMonthLabel()
      : ticket.period_month || getDefaultMonthLabel(),
    work_scope: ticket.work_scope || "TIM",
    unit: ticket.unit,
    work_type: workType,
    title: ticket.title,
    description: ticket.description,
    pillar: ticket.pillar || "DIGITAL",
    platform: ticket.platform || (ticket.work_type === "APLIKASI" ? "WEB" : "SUPERSET"),
    analytics_type: ticket.analytics_type || "DESCRIPTIVE",
    query_doc_url: ticket.query_doc_url || "",
    deliverable_url: ticket.deliverable_url || "",
    executor_nik: ticket.executor_nik || options.fallbackNik || "",
    date_str: isMaintenance ? getTodayDateStr() : ticket.date_str || getTodayDateStr(),
  };
}

async function fetchRecappedTicketIds(force = false): Promise<Set<string>> {
  if (!force && cachedIds) {
    return cachedIds;
  }
  if (!force && inFlightPromise) {
    return inFlightPromise;
  }

  const req = fetch("/api/dto/recap", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (Array.isArray(data?.entries)) {
        const ids = new Set<string>(
          (data.entries as RecapEntry[])
            .map((e) => (e.source_ticket_id ?? "").trim())
            .filter(Boolean)
        );
        cachedIds = ids;
        return ids;
      }
      return cachedIds ?? new Set<string>();
    })
    .catch(() => cachedIds ?? new Set<string>())
    .finally(() => {
      if (inFlightPromise === req) {
        inFlightPromise = null;
      }
    });

  inFlightPromise = req;
  return req;
}

/**
 * Shared cached hook for recapped source ticket IDs.
 * Fetches `/api/dto/recap` once per session and refreshes on recap updates or workspace sync.
 */
export function useRecappedTicketIds(): {
  recappedTicketIds: Set<string>;
  loaded: boolean;
  refresh: () => Promise<void>;
} {
  const [recappedTicketIds, setRecappedTicketIds] = useState<Set<string>>(
    () => cachedIds ?? new Set<string>()
  );
  const [loaded, setLoaded] = useState<boolean>(() => cachedIds !== null);

  const load = useCallback(async (force = false) => {
    const ids = await fetchRecappedTicketIds(force);
    setRecappedTicketIds(ids);
    setLoaded(true);
  }, []);

  const refresh = useCallback(() => load(true), [load]);

  useEffect(() => {
    let active = true;
    fetchRecappedTicketIds(false).then((ids) => {
      if (!active) return;
      setRecappedTicketIds(ids);
      setLoaded(true);
    });

    const handleRefresh = () => {
      fetchRecappedTicketIds(true).then((ids) => {
        if (!active) return;
        setRecappedTicketIds(ids);
        setLoaded(true);
      });
    };

    window.addEventListener(RECAP_UPDATED_EVENT, handleRefresh);
    window.addEventListener("dto:sync-workspace", handleRefresh);
    return () => {
      active = false;
      window.removeEventListener(RECAP_UPDATED_EVENT, handleRefresh);
      window.removeEventListener("dto:sync-workspace", handleRefresh);
    };
  }, []);

  return { recappedTicketIds, loaded, refresh };
}
