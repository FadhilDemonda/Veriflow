import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";

const addTaskSchema = z.object({
  title: z.string().trim().min(2, "Judul sub-poin tugas wajib diisi"),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = addTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Judul tugas tidak valid." },
        { status: 400 }
      );
    }

    const task = await getRepo().addWorkTask(id, parsed.data.title, session.nik);
    return NextResponse.json({ task }, { status: 201 });
  } catch (err) {
    console.error("Add work task error:", err);
    return NextResponse.json({ error: "Gagal menambah sub-poin tugas." }, { status: 500 });
  }
}
