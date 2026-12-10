import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; taskId: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, taskId } = await context.params;
  const body = await req.json().catch(() => null);
  if (body && typeof body.title === "string") {
    const trimmed = body.title.trim();
    if (!trimmed) {
      return NextResponse.json({ error: "Teks reminder wajib diisi." }, { status: 400 });
    }
    const task = await getRepo().updateWorkTaskTitle(id, taskId, trimmed);
    if (!task) return NextResponse.json({ error: "Sub-tugas tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ task });
  }

  const task = await getRepo().toggleWorkTask(id, taskId);
  if (!task) return NextResponse.json({ error: "Sub-tugas tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ task });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string; taskId: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, taskId } = await context.params;
  const ok = await getRepo().deleteWorkTask(id, taskId);
  if (!ok) return NextResponse.json({ error: "Sub-tugas tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
