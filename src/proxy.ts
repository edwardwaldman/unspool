import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy-session";

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  // CSRF backstop (the auth cookies are SameSite=Lax too): a state-changing API call sent by a browser from
  // another site is refused. Server-to-server calls (jobs, cron) send no Origin and are authenticated by secret.
  if ((pathname.startsWith("/api/") || pathname.startsWith("/auth/")) && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const origin = request.headers.get("origin");
    if (origin) {
      let sameHost = false;
      try {
        const o = new URL(origin);
        const proto = (request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(/:$/, "")).split(",")[0].trim();
        // Scheme too: http://www.unspool.cc (a downgraded or injected page) is not this site.
        sameHost = o.host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host")) && o.protocol === `${proto}:`;
      } catch {
        // "null" (sandboxed frames, file://) and junk are never same-origin
      }
      if (!sameHost) return NextResponse.json({ error: "Cross-site request refused" }, { status: 403 });
    }
  }
  // A sign-in code that lands on the homepage (Supabase falls back to its Site URL when the requested
  // redirect isn't allow-listed) goes to the real callback, so the session is still created.
  if (pathname === "/" && (searchParams.has("code") || searchParams.has("token_hash"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/callback";
    return NextResponse.redirect(url);
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except static assets, images, video, the web manifests, robots.txt, the sitemap and the Stripe webhook
    // (which needs the raw, untouched request). Crawlers and first-time visitors fetching these have no cookie: running
    // the proxy only handed them a fresh anonymous one and a no-store header, overriding /demo's cache header.
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|api/stripe/webhook|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp3|mp4|webm|ico|webmanifest)$).*)",
  ],
};
