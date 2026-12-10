import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";
import type { UserRole } from "@/types/domain";

export const SESSION_COOKIE_NAME = "dto_session";

export interface SessionPayload {
  nik: string;
  name: string;
  full_name: string;
  role: UserRole;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET || "ruang-dto-dev-secret-change-me-in-prod";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

function normalizeUserRole(raw: unknown): UserRole {
  if (raw === "ADMIN" || raw === "KOORDINATOR" || raw === "MANAJER") return raw;
  return "EXECUTOR";
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.nik || !payload.name) return null;
    return {
      nik: String(payload.nik),
      name: String(payload.name),
      full_name: String(payload.full_name || payload.name),
      role: normalizeUserRole(payload.role),
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}
