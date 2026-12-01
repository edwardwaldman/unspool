import { NextResponse } from "next/server";

/**
 * API answers are about the person asking (their plan, documents, usage), so no shared cache may keep one: Next sends
 * "public, max-age=0" by default, which lets a school or office proxy store a response. A route that really wants
 * caching passes its own Cache-Control.
 */
const PRIVATE = "private, no-store";

export function json<T>(data: T, init?: ResponseInit) {
  const res = NextResponse.json(data, init);
  if (!new Headers(init?.headers).has("cache-control")) res.headers.set("Cache-Control", PRIVATE);
  return res;
}

export function error(status: number, message: string, extra?: Record<string, unknown>) {
  const res = NextResponse.json({ error: message, ...extra }, { status });
  res.headers.set("Cache-Control", PRIVATE);
  return res;
}

export const notConfigured = () =>
  error(503, "Unspool isn't fully configured yet. Add the Supabase environment variables (see README).");
