"use client";

import { clearStash } from "../upload/file-stash";
import { supabaseBrowser } from "./supabase-browser";

/**
 * Before signing out (or after deleting the account): take this account off the device. Its push subscription (the
 * next person here kept getting its notifications, with document names), parked files and upload tokens in
 * IndexedDB, and typed drafts in this tab. Never throws: signing out must work even if one of these fails.
 */
export async function leaveDevice() {
  try {
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    const sub = await reg?.pushManager?.getSubscription();
    if (sub) {
      await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => undefined);
      await sub.unsubscribe().catch(() => undefined);
    }
  } catch {}
  await clearStash();
  try {
    // The tab's visit id too: the next person's visit starts fresh instead of carrying on this account's.
    for (const k of Object.keys(sessionStorage)) if (k.startsWith("unspool:") || k === "unspool_visit") sessionStorage.removeItem(k);
  } catch {}
}

/** Sign this browser out: the device cleanup above, the browser session, then the server's copy (which also starts a
 * fresh anonymous identity for whoever uses this browser next). Only this browser: Supabase's default scope ("global")
 * ended every session of the account, so signing out of a shared computer also signed the phone out. */
export async function signOutHere() {
  await leaveDevice();
  await (await supabaseBrowser()).auth.signOut({ scope: "local" }).catch(() => undefined);
  await fetch("/auth/signout", { method: "POST", redirect: "manual" }).catch(() => undefined);
}
