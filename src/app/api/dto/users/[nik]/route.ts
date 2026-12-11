import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";

const updateUserSchema = z.object({
  name: z.string().trim().min(2).optional(),
  full_name: z.string().trim().min(2).optional(),
  focus: z.string().trim().optional(),
  role: z.enum(["EXECUTOR", "KOORDINATOR", "MANAJER", "ADMIN"]).optional(),
  password: z.string().optional(),
  is_active: z.boolean().optional(),
  avatar_url: z.string().max(50000).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ nik: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { nik } = await context.params;
    const body = await req.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data update user tidak valid." }, { status: 400 });
    }

    const { password, ...rest } = parsed.data;
    const patch: Parameters<ReturnType<typeof getRepo>["updateUser"]>[1] = { ...rest };
    if (password && password.trim().length > 0) {
      if (password.trim().length < 4) {
        return NextResponse.json({ error: "Password minimal 4 karakter." }, { status: 400 });
      }
      patch.password_hash = await bcrypt.hash(password.trim(), 10);
    }

    const repo = getRepo();
    const updated = await repo.updateUser(nik, patch);
    if (!updated) {
      return NextResponse.json({ error: "User tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("Update user error:", err);
    return NextResponse.json({ error: "Gagal memperbarui user." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ nik: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { nik } = await context.params;
  if (nik === session.nik) {
    return NextResponse.json(
      { error: "Tidak dapat menghapus akun yang sedang login." },
      { status: 400 }
    );
  }

  const repo = getRepo();
  const ok = await repo.deleteUser(nik);
  if (!ok) {
    return NextResponse.json({ error: "User tidak ditemukan." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
