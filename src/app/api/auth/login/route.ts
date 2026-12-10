import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getRepo } from "@/lib/repo";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";

const loginSchema = z.object({
  nik: z.string().trim().min(1, "NIK wajib diisi"),
  password: z.string().min(1, "Password wajib diisi"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Input tidak valid." },
        { status: 400 }
      );
    }

    const repo = getRepo();
    const user = await repo.findUserByNik(parsed.data.nik);
    if (!user) {
      return NextResponse.json({ error: "NIK atau password salah." }, { status: 401 });
    }

    const valid = await bcrypt.compare(parsed.data.password, user.password_hash);
    if (!valid) {
      return NextResponse.json({ error: "NIK atau password salah." }, { status: 401 });
    }

    const token = await signSessionToken({
      nik: user.nik,
      name: user.name,
      full_name: user.full_name,
      role: user.role,
    });

    const res = NextResponse.json({
      user: {
        nik: user.nik,
        name: user.name,
        full_name: user.full_name,
        focus: user.focus,
        role: user.role,
      },
    });

    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      new URL(req.url).protocol === "https:";

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
      secure: isHttps,
    });

    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Terjadi kesalahan saat login." }, { status: 500 });
  }
}
