import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { isPushSub, removeSubscription, saveSubscription, sendPush } from "@/lib/push";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/** Turn notifications on for this device (signed-in accounts), then send a welcome one so they see it works. */
export async function POST(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  const body = (await req.json().catch(() => null)) as { subscription?: unknown } | null;
  if (!isPushSub(body?.subscription)) return error(400, "That subscription doesn't look right.");
  const err = await saveSubscription(viewer.userId, body.subscription);
  if (err) return error(500, "Couldn't turn notifications on. Try again.");
  // To this device only: it used to go to every device on the account on every call, a free way to make the server
  // send a burst of pushes.
  await sendPush(viewer.userId, { title: "Notifications are on 🔔", body: "We'll tell you when your reels and your free reel are ready.", url: "/studio", tag: "welcome" }, { endpoint: body.subscription.endpoint });
  return json({ ok: true });
}

/** Turn notifications off for this device. */
export async function DELETE(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  const body = (await req.json().catch(() => null)) as { endpoint?: unknown } | null;
  if (typeof body?.endpoint === "string") await removeSubscription(viewer.userId, body.endpoint);
  return json({ ok: true });
}
