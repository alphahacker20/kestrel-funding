import { NextResponse, type NextRequest } from "next/server";

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];

/** Public origin as seen by the visitor (behind a tunnel/proxy Host is the internal origin). */
function public_origin(req: NextRequest): string {
  const forwarded_host = req.headers.get("x-forwarded-host");
  if (forwarded_host) {
    const proto = req.headers.get("x-forwarded-proto") === "http" ? "http" : "https";
    return `${proto}://${forwarded_host.split(",")[0].trim()}`;
  }
  return req.nextUrl.origin;
}

/**
 * 1. Captures affiliate `ref` (7-day cookie) and UTM parameters (30-day cookie).
 * 2. Fast-path guard for private areas: no session cookie at all → real 307 redirect
 *    (the server layouts still verify the signature; this only avoids a streaming 200
 *    shell rendered before `redirect()` fires).
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    if (!req.cookies.get("kf_admin")?.value) {
      return NextResponse.redirect(new URL("/admin/login", public_origin(req)));
    }
  }

  if ((pathname === "/dashboard" || pathname.startsWith("/dashboard/") || pathname === "/affiliates/dashboard") && !req.cookies.get("kf_session")?.value) {
    return NextResponse.redirect(new URL("/login", public_origin(req)));
  }

  const res = NextResponse.next();
  const params = req.nextUrl.searchParams;

  const ref = params.get("ref");
  if (ref && /^[A-Za-z0-9_-]{3,32}$/.test(ref)) {
    res.cookies.set("kf_ref", ref, {
      maxAge: 7 * 24 * 60 * 60,
      path: "/",
      sameSite: "lax",
    });
  }

  const utm: Record<string, string> = {};
  for (const key of UTM_KEYS) {
    const value = params.get(key);
    if (value) utm[key] = value.slice(0, 120);
  }
  if (Object.keys(utm).length > 0) {
    res.cookies.set("kf_utm", JSON.stringify(utm), {
      maxAge: 30 * 24 * 60 * 60,
      path: "/",
      sameSite: "lax",
    });
  }
  return res;
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)"],
};
