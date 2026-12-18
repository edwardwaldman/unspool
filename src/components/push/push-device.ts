// This device's web push subscription, outside React so it can be tested with stand-ins for the browser's push APIs.

function keyBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const post = (subscription: PushSubscriptionJSON, resync = false) =>
  fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription, ...(resync ? { resync: true } : {}) }) });

/**
 * Subscribe this browser and save it on the account. Permission must already be granted. When the server doesn't save
 * it (signed out: 401, or any other refusal), a subscription made here is undone again: the app reads "on" from the
 * browser alone, so a subscription the server never stored kept every screen saying notifications were on while
 * nothing could reach the device. Null when saved, else what to tell the person.
 */
export async function subscribeDevice(): Promise<string | null> {
  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  const { key } = (await (await fetch("/api/push/key")).json()) as { key: string };
  const existing = await reg.pushManager.getSubscription();
  const sub = existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
  const res = await post(sub.toJSON()).catch(() => null);
  if (res?.ok) return null;
  if (!existing) await sub.unsubscribe().catch(() => undefined);
  const body = res ? ((await res.json().catch(() => ({}))) as { error?: string; code?: string }) : {};
  if (body.code === "auth") return "Sign in to turn on notifications.";
  return body.error ?? "Couldn't turn notifications on.";
}

const SYNCED = "unspool:push-synced";
const synced = new Set<string>();

/**
 * Signed in with notifications on in this browser: make sure the account has this device (once per account and device).
 * A device subscribed before the person had an account (or by an older app) was never saved for it, so no push could
 * reach it; the save is the same idempotent one enable() makes, minus the welcome notification (`resync`).
 */
export async function resyncDevice(userId: string): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  const mark = `${userId} ${sub.endpoint}`;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(SYNCED);
  } catch {}
  if (synced.has(mark) || saved === mark) return;
  synced.add(mark);
  const res = await post(sub.toJSON(), true).catch(() => null);
  if (!res?.ok) return;
  try {
    localStorage.setItem(SYNCED, mark);
  } catch {}
}
