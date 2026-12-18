import { supabaseConfigured } from "@/lib/config";
import { tierOf } from "@/lib/credits";
import { error, json, notConfigured } from "@/lib/http";
import { createParentLink, parentPayEnabled } from "@/lib/parent-pay";
import { isParentKind } from "@/lib/parent-pay-shared";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/**
 * Whether the checkout exit question may offer "Ask a parent to pay" to this visitor: the owner's switch is on and
 * they're signed in without a plan. Asked only after they answer "No card".
 */
export async function GET() {
  if (!supabaseConfigured || !(await parentPayEnabled())) return json({ enabled: false });
  const viewer = await getViewer();
  return json({ enabled: Boolean(viewer.userId && viewer.profile && tierOf(viewer.profile) === "free") });
}

/** A new link for a parent to pay for this account's Plus. Body: { kind: "trial" | "subscription" }, the checkout they left. */
export async function POST(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const body = (await req.json().catch(() => ({}))) as { kind?: unknown };
  const viewer = await getViewer();
  try {
    const r = await createParentLink(viewer, isParentKind(body.kind) ? body.kind : "subscription", new URL(req.url).origin);
    if (!r.ok) return error(r.status, r.error, { code: r.code });
    return json({ url: r.url, name: r.shownName, expiresAt: r.expiresAt });
  } catch (err) {
    console.error("[parent-pay] create failed", (err as Error)?.message);
    return error(503, "Couldn't make a link. Try again in a minute.", { code: "failed" });
  }
}
