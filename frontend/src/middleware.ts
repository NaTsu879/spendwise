import { NextResponse, type NextRequest } from "next/server";

/**
 * Logged-out visitors can't open app pages. The access token is only in memory, so the server
 * checks for the httpOnly refresh cookie instead. If that cookie is stale, the app's own refresh
 * call fails, the API clears the cookie and the user still ends up on /login.
 */
const REFRESH_COOKIE = "refresh_token";

export function middleware(request: NextRequest) {
  if (request.cookies.has(REFRESH_COOKIE)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/dashboard/:path*", "/transactions/:path*", "/budgets/:path*", "/categories/:path*", "/settings/:path*"],
};
