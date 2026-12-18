"use client";

import Link from "next/link";
import { useEffect } from "react";
import { openAuth } from "./auth-store";
import { Wordmark } from "../ui/icons";

/** Said in the pop-up after a failed sign-in: it opens over this page, which covered the page's own error line. */
const FAILED = "That sign-in didn't go through: the link may have expired or been used already. Try again here.";

/**
 * /login: the same sign-in pop-up as everywhere else (Google, email and password, sign up), opened straight away,
 * then on to where they were going. The page behind it is just the logo and a way to reopen it.
 */
export function LoginScreen({ next, error, mode = "login" }: { next: string; error?: string; mode?: "login" | "signup" }) {
  const open = () => openAuth(mode, { next, reason: error ? FAILED : undefined, onDone: () => window.location.assign(next) });
  useEffect(() => {
    open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="w-full max-w-[380px] text-center">
      <Link href="/" className="inline-block">
        <Wordmark size={26} />
      </Link>
      <h1 className="mt-10 font-display text-[32px] leading-none text-ink">Sign in</h1>
      <p className="mt-3 text-[15px] text-muted">Keep your reels and pick up where you left off.</p>
      {error && <p className="mt-4 rounded-[14px] bg-coral/10 px-4 py-3 text-[14px] text-coral">That sign-in didn&apos;t go through. Try again.</p>}
      <button type="button" onClick={open} className="mt-7 min-h-[50px] w-full rounded-full bg-thread text-[15.5px] font-semibold text-paper hover:opacity-90">
        Sign in or create an account
      </button>
      <Link href="/" className="mt-2 inline-flex min-h-[44px] items-center text-[14px] text-muted hover:text-ink">
        Back to Unspool
      </Link>
    </div>
  );
}
