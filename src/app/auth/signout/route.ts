import { NextResponse } from "next/server";
import { ANON_COOKIE } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const res = NextResponse.redirect(new URL("/", req.url), { status: 303 });
  // The next person on this browser starts with a fresh anonymous identity, not this one.
  res.cookies.delete(ANON_COOKIE);
  return res;
}
