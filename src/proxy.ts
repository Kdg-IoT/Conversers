import { NextResponse, type NextRequest } from "next/server";
import { refreshSession } from "@/lib/auth/session-proxy";

const PUBLIC_PATHS = ["/login"];

export async function proxy(request: NextRequest) {
  const { response, isAuthenticated } = await refreshSession(request);
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.includes(pathname);

  if (!isAuthenticated && !isPublic) {
    return redirectKeepingCookies(request, response, "/login");
  }
  if (isAuthenticated && pathname === "/login") {
    return redirectKeepingCookies(request, response, "/");
  }
  return response;
}

/** Redirect while keeping any refreshed session cookies. */
function redirectKeepingCookies(
  request: NextRequest,
  sessionResponse: NextResponse,
  to: string,
) {
  const redirect = NextResponse.redirect(new URL(to, request.url));
  for (const cookie of sessionResponse.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  return redirect;
}

export const config = {
  // Pages only. API routes (device API, cron, webhooks) do their own auth.
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
