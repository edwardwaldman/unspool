import { after } from "next/server";
import { EMAIL_PROBLEM_TEXT, emailProblem, seedBlockedEmailDomainsIfEmpty } from "@/lib/blocked-email";
import { supabaseConfigured } from "@/lib/config";
import { json } from "@/lib/http";
import { claimRate } from "@/lib/rate";
import { clientIpHash } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// Room for the first-time list load (about 5,000 domains) after the response.
export const maxDuration = 60;

/**
 * Asked by the sign-up and change-email forms before they send the address to Supabase: is it a temporary address, or
 * one that can't receive mail? It says nothing about accounts (whether that email is signed up), only about the domain.
 * The database refuses listed temp-mail domains on its own; this adds the clear message and catches new ones.
 */
export async function POST(req: Request) {
  if (!supabaseConfigured) return json({ ok: true });
  const body = (await req.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().slice(0, 320) : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: "Enter a valid email address." });
  // The list check is one indexed lookup; the mail-server check looks up DNS, so past a few dozen an hour from one
  // network (a school signing up together) only the list is checked. Nobody is refused for checking too often.
  const dnsOk = (await claimRate(`emailcheck:${await clientIpHash()}`, 40, 3600)) !== false;
  after(() => seedBlockedEmailDomainsIfEmpty());
  const problem = await emailProblem(email, { dns: dnsOk }).catch((err) => {
    console.error("[email-check] failed", err);
    return null;
  });
  return problem ? json({ ok: false, reason: problem, error: EMAIL_PROBLEM_TEXT[problem] }) : json({ ok: true });
}
