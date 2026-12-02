"use client";

import { useState } from "react";
import { signOutHere } from "./leave-device";

/** Sign out, taking the account's notifications, parked files and drafts off this device first. */
export function SignOutButton({ className }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  return (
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
      {busy ? "Signing out" : "Sign out"}
    </button>
  );
}
