"use client";

import { useEffect, useState } from "react";

// Whether the signed-in account looks like the owner, for showing the "Owner panel" link and the test-view box only.
// The browser gets a salted hash, never the address itself: the owner's login email used to ship in every page's
// JavaScript (half of what someone needs to target the most powerful account). Every server check is separate and
// authoritative (lib/owner.ts + lib/viewer.ts). Override with NEXT_PUBLIC_OWNER_EMAIL_HASHES (comma-separated).
const HASHES = (process.env.NEXT_PUBLIC_OWNER_EMAIL_HASHES ?? "54b44c863384b307c580a620303205b8cdb121afcbe05ec2506a7aa4aaf38bed")
  .split(",")
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

async function hashEmail(email: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`unspool-owner:${email.trim().toLowerCase()}`));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** True once the email is known to hash to an owner address (false while checking or for anyone else). */
export function useLooksLikeOwner(email: string | null | undefined) {
  const [owner, setOwner] = useState<{ email: string; yes: boolean } | null>(null);
  useEffect(() => {
    if (!email || typeof crypto === "undefined" || !crypto.subtle) return;
    let live = true;
    void hashEmail(email).then((h) => live && setOwner({ email, yes: HASHES.includes(h) }));
    return () => {
      live = false;
    };
  }, [email]);
  return Boolean(email && owner?.email === email && owner.yes);
}
