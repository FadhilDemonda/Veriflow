import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/dto/login") {
    return NextResponse.next();
  }

  const isDtoPage = pathname === "/dto" || pathname.startsWith("/dto/");
  const isDtoApi = pathname.startsWith("/api/dto/");

  if (!isDtoPage && !isDtoApi) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    if (isDtoApi) {
      return NextResponse.json({ error: "Sesi berakhir. Silakan login kembali." }, { status: 401 });
    }
    const loginUrl = new URL("/dto/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dto/:path*", "/api/dto/:path*"],
};
