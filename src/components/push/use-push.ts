"use client";

import { useCallback, useEffect, useState } from "react";
import { track } from "../analytics/track";
import { useSessionUser } from "../auth/use-session";
import { resyncDevice, subscribeDevice } from "./push-device";

// Web push in the browser. iPhones only allow it once Unspool is added to the Home Screen (iOS 16.4+), so there the
// state is "needs-install" until it's opened from the Home Screen.
const CHANGED = "unspool:push-changed";
export type PushState = "loading" | "unsupported" | "needs-install" | "off" | "on" | "denied";

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export function usePush() {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);

  const check = useCallback(async () => {
    if (!supported()) return setState(isIOS() && !standalone() ? "needs-install" : "unsupported");
    if (Notification.permission === "denied") return setState("denied");
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    setState(sub && Notification.permission === "granted" ? "on" : "off");
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => void check().catch(() => setState("unsupported")), 0);
    // Turning it on or off in one place (menu, card, loading screen) updates the others.
    const sync = () => void check().catch(() => undefined);
    window.addEventListener(CHANGED, sync);
    return () => (window.clearTimeout(t), window.removeEventListener(CHANGED, sync));
  }, [check]);

  // On in this browser and signed in: the account gets this device, if it never did (subscribed while signed out).
  const user = useSessionUser();
  const userId = user ? user.id : null;
  useEffect(() => {
    if (state === "on" && userId) void resyncDevice(userId).catch(() => undefined);
  }, [state, userId]);

  /** Must run from a tap: browsers only show the permission prompt for a user gesture. */
  const enable = useCallback(async (from = "studio"): Promise<string | null> => {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        track("push_denied", from);
        return permission === "denied" ? "Notifications are blocked. Turn them on in your settings." : null;
      }
      const err = await subscribeDevice();
      if (err) {
        setState("off");
        return err;
      }
      setState("on");
      window.dispatchEvent(new Event(CHANGED));
      track("push_enabled", from);
      return null;
    } catch {
      return "Couldn't turn on notifications in this browser.";
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => null);
        await sub.unsubscribe();
      }
      setState("off");
      window.dispatchEvent(new Event(CHANGED));
      track("push_disabled");
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, busy, enable, disable };
}
