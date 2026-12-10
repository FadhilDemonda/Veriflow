import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";

const createUserSchema = z.object({
  nik: z.string().trim().min(2, "NIK wajib diisi"),
  name: z.string().trim().min(2, "Nama panggilan wajib diisi"),
  full_name: z.string().trim().min(2, "Nama lengkap wajib diisi"),
  focus: z.string().trim().optional().default(""),
  role: z.enum(["EXECUTOR", "KOORDINATOR", "MANAJER", "ADMIN"]).optional().default("EXECUTOR"),
  password: z.string().min(4, "Password minimal 4 karakter"),
  is_active: z.boolean().optional().default(true),
});

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const repo = getRepo();
  const users = await repo.listAllUsers();
  return NextResponse.json({ users });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data user tidak valid." },
        { status: 400 }
      );
    }

    const repo = getRepo();
    const existing = await repo.findUserByNik(parsed.data.nik);
    if (existing) {
      return NextResponse.json(
        { error: `NIK ${parsed.data.nik} sudah terdaftar.` },
        { status: 409 }
      );
    }

    const password_hash = await bcrypt.hash(parsed.data.password, 10);
    const created = await repo.createUser({
      nik: parsed.data.nik,
      name: parsed.data.name.toUpperCase(),
      full_name: parsed.data.full_name,
      focus: parsed.data.focus,
      role: parsed.data.role,
      password_hash,
      is_active: parsed.data.is_active,
      created_at: new Date().toISOString(),
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    console.error("Create user error:", err);
    return NextResponse.json({ error: "Gagal menambah user." }, { status: 500 });
  }
}
