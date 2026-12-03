import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { newAnonToken, readAnonToken } from "../anon-token";
import { ANON_COOKIE, REF_COOKIE } from "../config";

/** Refresh the Supabase auth session and make sure every visitor has an anonymous session token. */
export async function updateSession(request: NextRequest) {
  // Only a cookie this server signed counts (an unsigned or forged one is replaced).
  let anon = request.cookies.get(ANON_COOKIE)?.value;
  const newAnon = !(await readAnonToken(anon));
  if (newAnon) {
    anon = (await newAnonToken()).value;
    request.cookies.set(ANON_COOKIE, anon);
  }

  let response = NextResponse.next({ request });
  const cacheHeaders: Record<string, string> = {};

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          // Secure in production (the library leaves it to us, so session cookies could go over plain http on a
          // downgraded link), and the no-store headers it hands over: a response that sets a session must never be
          // cached by a CDN and replayed to someone else. Both were dropped here.
          const secure = process.env.NODE_ENV === "production";
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, { ...options, ...(secure ? { secure: true } : {}) }));
          Object.entries(headers ?? {}).forEach(([k, v]) => (cacheHeaders[k] = v));
        },
      },
    });
    // Do not put code between createServerClient and getClaims(): it refreshes the session.
    await supabase.auth.getClaims();
  }

  Object.entries(cacheHeaders).forEach(([k, v]) => response.headers.set(k, v));
  if (newAnon) {
    // 30 days, not a year: signed-out uploads are deleted after 7, and the cookie is replaced at sign-in and sign-out,
    // so the next person on a shared browser doesn't inherit someone else's anonymous uploads.
    response.cookies.set(ANON_COOKIE, anon!, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    response.headers.set("Cache-Control", "private, no-cache, no-store, must-revalidate, max-age=0");
  }
  // Arrived from a share link's call to action (?ref=share&s=<slug>): remember it (first touch only).
  const s = request.nextUrl.searchParams.get("s");
  if (request.nextUrl.searchParams.get("ref") === "share" && s && /^[A-Za-z0-9_-]{4,16}$/.test(s) && !request.cookies.get(REF_COOKIE)) {
    response.cookies.set(REF_COOKIE, s, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return response;
}
