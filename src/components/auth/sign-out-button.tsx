"use client";

import { useState } from "react";
import { signOutHere } from "./leave-device";

/** Sign out, taking the account's notifications, parked files and drafts off this device first. */
export function SignOutButton({ className }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className={className}>
        Sign out
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="text-[14px] text-ink">Are you sure?</span>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await signOutHere();
          window.location.replace("/");
        }}
        className={className}
      >
        {busy ? "Signing out" : "Yes, sign out"}
      </button>
      <button type="button" disabled={busy} onClick={() => setAsking(false)} className="text-[14px] text-muted underline underline-offset-4">
        Cancel
      </button>
    </span>
  );
}
