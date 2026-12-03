import { headers } from "next/headers";
import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { TERMS_VERSION } from "@/lib/legal";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { clientIpHash, getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/** Record that this account agreed to the current terms, with when, how and from where (the evidence if it's ever disputed). */
async function record(userId: string, method: "prompt" | "signup") {
  const db = adminClient();
  const ua = (await headers()).get("user-agent")?.slice(0, 300) ?? null;
  const at = new Date().toISOString();
  await db.from("terms_acceptances").insert({ user_id: userId, version: TERMS_VERSION, method, ip_hash: await clientIpHash(), user_agent: ua, accepted_at: at });
  await db.from("profiles").update({ terms_version: TERMS_VERSION, terms_accepted_at: at }).eq("id", userId);
}

/** Does this signed-in account still need to agree to the current Terms and Privacy Policy? */
export async function GET() {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.userId) return json({ needsAccept: false, version: TERMS_VERSION });
  const { data: p } = await adminClient().from("profiles").select("terms_version").eq("id", viewer.userId).maybeSingle<{ terms_version: string | null }>();
  if (p?.terms_version === TERMS_VERSION) return json({ needsAccept: false, version: TERMS_VERSION });
  // Signed up on or after this version's effective date: they ticked "I agree" on the sign-up form for this version.
  const { data: auth } = await (await createClient()).auth.getUser();
  const meta = (auth.user?.user_metadata ?? {}) as { terms_version?: unknown };
  if (auth.user?.id === viewer.userId && meta.terms_version === TERMS_VERSION) {
    await record(viewer.userId, "signup");
    return json({ needsAccept: false, version: TERMS_VERSION });
  }
  return json({ needsAccept: true, version: TERMS_VERSION });
}

/** "Agree and continue" on the updated-terms prompt. Body: { version } (must be the current one). */
export async function POST(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  const body = (await req.json().catch(() => null)) as { version?: unknown; agree?: unknown } | null;
  if (body?.agree !== true || body.version !== TERMS_VERSION) return error(400, "Please agree to the current terms.");
  await record(viewer.userId, "prompt");
  return json({ ok: true });
}
