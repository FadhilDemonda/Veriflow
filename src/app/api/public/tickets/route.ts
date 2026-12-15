import { NextResponse } from "next/server";
import { z } from "zod";
import { getRepo } from "@/lib/repo";
import { moveAttachmentsToTicketFolder } from "@/lib/drive-client";
import { buildUatLink } from "@/lib/workflow";
import { getMasterFormConfig } from "@/lib/master-data";
import {
  getWorkTypeForFormType,
  summarizeFormPayload,
} from "@/lib/form-templates";

const createPublicTicketSchema = z.object({
  requester_name: z.string().trim().min(2, "Nama pemohon wajib diisi"),
  requester_wa: z.string().trim().min(4, "No. WA / ext wajib diisi"),
  unit: z.string().trim().min(2, "Unit wajib dipilih"),
  title: z.string().trim().min(3, "Judul permintaan wajib diisi"),
  work_type: z.enum(["VISUALISASI", "APLIKASI"]).optional(),
  description: z.string().trim().optional(),
  form_type: z.string().trim().optional().default("Permintaan Dashboard"),
  form_payload: z.record(z.unknown()).optional(),
  attachment_url: z.string().trim().optional().default(""),
  attachment_name: z.string().trim().optional().default(""),
});

// Simple in-memory rate limiter (5 requests per minute per IP)
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const recent = (ipHits.get(ip) ?? []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 8) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  return false;
}

export async function POST(req: Request) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "local";
    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: "Terlalu banyak pengiriman. Coba lagi dalam 1 menit." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = createPublicTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data request tidak valid." },
        { status: 400 }
      );
    }

    let workType = parsed.data.work_type;
    if (!workType) {
      const config = await getMasterFormConfig();
      const matched = config.formTypes.find((ft) => ft.value === parsed.data.form_type);
      workType = matched?.workType ?? getWorkTypeForFormType(parsed.data.form_type);
    }
    const description =
      parsed.data.description && parsed.data.description.length >= 3
        ? parsed.data.description
        : parsed.data.form_payload
        ? summarizeFormPayload(parsed.data.form_type, parsed.data.form_payload)
        : parsed.data.title;

    const repo = getRepo();
    const ticket = await repo.createTicket({
      source_type: "UNIT_REQUEST",
      requester_name: parsed.data.requester_name,
      requester_wa: parsed.data.requester_wa,
      unit: parsed.data.unit,
      title: parsed.data.title,
      work_type: workType,
      description,
      status: "SUBMITTED",
      form_type: parsed.data.form_type,
      form_payload: parsed.data.form_payload,
      attachment_url: parsed.data.attachment_url,
      attachment_name: parsed.data.attachment_name,
    });

    if (ticket.attachment_url) {
      try {
        await moveAttachmentsToTicketFolder(ticket.attachment_url, ticket.ticket_id);
      } catch (moveErr) {
        console.warn("Gagal memindahkan lampiran ke folder tiket di Drive:", moveErr);
      }
    }

    await repo.appendLog({
      ticket_id: ticket.ticket_id,
      actor_name: ticket.requester_name,
      action: "SUBMIT_REQUEST",
      from_status: "",
      to_status: "SUBMITTED",
      note: `Request baru dari unit ${ticket.unit}`,
    });

    try {
      await repo.createNotification({
        type: "NEW_REQUEST",
        ticket_id: ticket.ticket_id,
        recipient_nik: "ALL",
        actor_name: ticket.requester_name,
        title: "Request Unit Baru",
        message: `${ticket.requester_name} (${ticket.unit}) mengajukan #${ticket.ticket_id} — ${ticket.title}`,
      });
    } catch (err) {
      console.error("Create notification error:", err);
    }

    const baseUrl =
      process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin || "http://localhost:3000";

    return NextResponse.json(
      {
        ticket_id: ticket.ticket_id,
        uat_token: ticket.uat_token,
        magic_link: buildUatLink(ticket, baseUrl),
        title: ticket.title,
        requester_name: ticket.requester_name,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create public ticket error:", err);
    return NextResponse.json({ error: "Gagal mengirim request." }, { status: 500 });
  }
}
