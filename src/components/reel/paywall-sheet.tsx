"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "../auth/supabase-browser";
import type { SpoolDTO, ViewerDTO } from "@/lib/spool-types";
import { track } from "../analytics/track";
import { openAuth } from "../auth/auth-store";
import { emailRefusal, refusedByDatabase } from "../auth/email-check";
import { PROVIDER_NAME, SocialButtons, startSocialSignIn, type SocialProvider } from "../auth/social-sign-in";
import { BigUpload } from "../landing/info-slide";
import { Sheet } from "../ui/sheet";

/** Signed out (or the demo): sign in (Google / magic link / password) and come back to the same reel. */
export function PaywallSheet({
  open,
  onClose,
  spool,
  viewer,
  reel,
}: {
  open: boolean;
  onClose: () => void;
  spool: SpoolDTO;
  viewer: ViewerDTO | null;
  reel: number;
}) {
  const [busy, setBusy] = useState<"email" | "social" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const wanted = !viewer?.signedIn;
  const signedIn = Boolean(viewer?.signedIn);

  const nextPath = () => `/s/${spool.id}?reel=${reel}`;
  const callback = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath())}`;

  const social = async (provider: SocialProvider) => {
    if (!wanted) return;
    setBusy("social");
    track("auth_social", PROVIDER_NAME[provider]);
    const { error } = await startSocialSignIn(provider, callback()).catch(() => ({ error: { message: "Couldn't reach sign-in. Check your connection and try again." } }));
    if (error) {
      setErr(error.message);
      setBusy(null);
    }
  };

  const magic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wanted || !email.trim()) return;
    setBusy("email");
    // An email link makes the account if there isn't one: temporary inboxes are refused first, with a clear reason.
    const refusal = await emailRefusal(email.trim());
    if (refusal) {
      setBusy(null);
      return setErr(refusal);
    }
    const { error } = await (await supabaseBrowser()).auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: callback() },
    });
    setBusy(null);
    if (error) setErr(refusedByDatabase(error.message) ?? error.message);
    else setSent(true);
  };

  const startUpload = () => openAuth("signup", { next: "/studio", onDone: () => (window.location.href = "/studio") });
  // Signed out on a locked reel: the normal sign-up pop-up (the same one as everywhere else), coming back to this
  // reel afterwards. The old sheet below (Google, email link) was a different, rougher sign-up.
  const useNormal = open && wanted && !signedIn && !spool.demo;
  useEffect(() => {
    if (!useNormal) return;
    openAuth("signup", { next: nextPath(), onDone: () => window.location.reload() });
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useNormal]);
  if (useNormal) return null;
  // The demo: no sheet, just the upload block centered on a full-screen gate that can't be dismissed.
  if (spool.demo) return <DemoGate open={open} onUpload={startUpload} />;
  return (
    <Sheet open={open} onClose={onClose} label="Sign in">
      {spool.demo ? (
        <div className="pb-1">
          <div className="label">That&apos;s the sample</div>
          <h2 className="mt-2 font-display text-[34px] leading-[1.05]">Now make reels from your own notes.</h2>
          <p className="mt-2 text-[15px] text-muted">Drop a PDF, chapter or slides and get reels like these.</p>
          {/* No close, no second option: uploading needs an account, so this opens sign-up, then the file picker. */}
          <button
            type="button"
            onClick={startUpload}
            className="btn-primary mt-6 w-full py-3.5 text-[15px]"
          >
            Upload a document
          </button>
        </div>
      ) : wanted && !signedIn ? (
        <div className="pb-1">
          <div className="label">Free account</div>
          <h2 className="mt-2 font-display text-[34px] leading-[1.05]">Sign in to keep going.</h2>
          <p className="mt-2 text-[14px] text-muted">You&apos;ll come back to reel {reel}.</p>
          {sent ? (
            <div className="mt-6 border border-line p-4 text-[14.5px] text-ink/85">
              Sign-in link sent to <span className="text-ink">{email}</span>. Open it on this device.
            </div>
          ) : (
            <>
              <SocialButtons className="mt-6" onPick={social} disabled={busy !== null} />
              <div className="label my-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-line" /> or <div className="h-px flex-1 bg-line" />
              </div>
              <form onSubmit={magic} className="flex">
                <input
                  type="email"
                  required
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="field min-w-0 flex-1 px-4 py-3 text-[16px]"
                />
                <button type="submit" disabled={busy !== null} className="btn-secondary -ml-px px-4 text-[14px]">
                  {busy === "email" ? "Sending" : "Email link"}
                </button>
              </form>
            </>
          )}
          {!sent && (
            <button
              type="button"
              onClick={() => {
                openAuth("login", { next: nextPath(), onDone: () => window.location.reload() });
              }}
              className="mt-4 w-full text-center text-[13.5px] text-thread hover:underline"
            >
              Use email and password instead
            </button>
          )}
          <button type="button" onClick={onClose} className="mt-5 w-full text-center text-[13.5px] text-muted">
            Not now
          </button>
        </div>
      ) : (
        <div className="pb-1 text-[15px] text-muted">Loading your plan.</div>
      )}
      {err && <p className="mt-3 text-center text-[13px] text-coral">{err}</p>}
    </Sheet>
  );
}


/** Full-screen gate after the demo reels: the landing page's upload block, centered. No close, no escape keys. */
function DemoGate({ open, onUpload }: { open: boolean; onUpload: () => void }) {
  useEffect(() => {
    if (!open) return;
    track("demo_gate");
    const block = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", " ", "Escape", "j", "k"].includes(e.key) && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", block, true);
    return () => window.removeEventListener("keydown", block, true);
  }, [open]);
  if (!open) return null;
  return (
    <div role="dialog" aria-modal aria-labelledby="demo-gate-title" className="fixed inset-0 z-[60] flex flex-col overflow-y-auto overflow-x-hidden bg-paper/90 px-4 backdrop-blur-[3px]" onWheel={(e) => e.preventDefault()}>
      {/* Centred, and scrolls rather than clips on a short phone. */}
      <div className="my-auto w-full pt-10">
        {/* Says why the reels stopped: the gate was an upload button with no heading, straight after reel 3. */}
        <div className="mx-auto w-full max-w-[520px] text-center md:mb-8">
          <div className="label">That&apos;s the sample</div>
          <h2 id="demo-gate-title" className="mt-2 font-display text-[26px] leading-[1.1] text-ink md:text-[34px]">Now make reels from your own notes.</h2>
        </div>
        <BigUpload onClick={onUpload} demoLink={false} />
      </div>
    </div>
  );
}
