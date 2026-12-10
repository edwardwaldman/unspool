import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { tierOf } from "@/lib/credits";
import { PLANS } from "@/lib/plans";
import { deleteAccount } from "@/lib/account-delete";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/** What the Manage account popup shows: name, email, plan name, a short account ID and how the account signs in. */
export async function GET() {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Not signed in", { code: "auth" });
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;

  // A short, stable ID to quote to support (the start of the account's id), not a signup count.
  const accountId = viewer.userId.replace(/-/g, "").slice(0, 8).toUpperCase();
  const meta = (user?.user_metadata ?? {}) as { display_name?: string; full_name?: string; name?: string };
  const name = (meta.display_name ?? meta.full_name ?? meta.name ?? "").trim();
  const providers = (user?.app_metadata?.providers as string[] | undefined) ?? [];
  return json({
    email: user?.email ?? viewer.email,
    plan: PLANS[tierOf(viewer.profile)].name,
    tier: tierOf(viewer.profile),
    accountId,
    name,
    provider: (user?.app_metadata?.provider as string | undefined) ?? "email",
    hasPassword: providers.length === 0 || providers.includes("email"),
    hasBilling: Boolean(viewer.profile?.stripe_customer_id),
  });
}

/** Permanently delete the signed-in account (refused while a subscription or trial can still charge): files, then the auth user. */
export async function DELETE(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Not signed in", { code: "auth" });
  // The "type DELETE" step lived only in the browser: any script running as the user could delete the account.
  const body = (await req.json().catch(() => null)) as { confirm?: unknown } | null;
  if (body?.confirm !== "DELETE") return error(400, "Type DELETE to confirm.");
  // A session Supabase still accepts (a signed-out or revoked one keeps a valid-looking token until it expires), and
  // a sign-in from the last day: a session left open on a shared computer can't delete the account.
  const supabase = await createClient();
  const { data: live, error: liveErr } = await supabase.auth.getUser();
  if (liveErr || live.user?.id !== viewer.userId) return error(401, "Sign in again to delete your account.", { code: "reauth" });
  const { data: claimsData } = await supabase.auth.getClaims();
  const amr = ((claimsData?.claims as { amr?: { timestamp?: number }[] } | undefined)?.amr ?? []).map((a) => Number(a.timestamp) || 0);
  if (Date.now() / 1000 - Math.max(0, ...amr) > 24 * 3600) {
    return error(401, "For your safety, log out and log back in, then delete your account.", { code: "reauth" });
  }
  const done = await deleteAccount(viewer.userId, viewer.realEmail ?? viewer.email);
  if (!done.ok) return error(done.status, done.message, done.code ? { code: done.code } : undefined);
  await supabase.auth.signOut().catch(() => undefined);
  return json({ ok: true });
}
