"use client";

import { useState } from "react";
import { track } from "../analytics/track";
import { PARENT_LINK_DAYS, shareMessage, smsHref, whatsappHref, type ParentKind } from "@/lib/parent-pay-shared";

/** Whether "Ask a parent to pay" is on for this visitor (the owner's switch; lib/parent-pay.ts). False on any error. */
export function parentPayOn(): Promise<boolean> {
  return fetch("/api/parent-pay", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((b: { enabled?: boolean } | null) => b?.enabled === true)
    .catch(() => false);
}

type Made = { url: string; name: string };

/**
 * "Ask a parent to pay", under the checkout exit question once the answer is "No card": makes a link for a parent to
 * pay for this account's Plus on their own phone, and shares it from the student's phone (share sheet, copy, text,
 * WhatsApp). Unspool never asks for or emails the parent.
 */
export function AskParent({ kind }: { kind: ParentKind }) {
  const [made, setMade] = useState<Made | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const make = async () => {
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/parent-pay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }) }).catch(() => null);
    const body = (await res?.json().catch(() => ({}))) as { url?: string; name?: string; error?: string } | undefined;
    setBusy(false);
    if (res?.ok && body?.url) {
      setMade({ url: body.url, name: body.name ?? "" });
      track("parent_pay_link", kind);
    } else setErr(body?.error ?? (res ? "Couldn't make a link. Try again in a minute." : "No connection. Check your internet and try again."));
  };

  if (!made) {
    return (
      <div className="mt-4 rounded-[16px] border border-line p-4" data-testid="ask-parent">
        <div className="text-[14.5px] font-semibold text-ink">No card? Ask a parent to pay</div>
        <p className="mt-1 text-[13px] leading-snug text-muted">Send them a link. They see what Unspool is and the price, and pay on their own phone.</p>
        <button type="button" onClick={make} disabled={busy} className="btn-secondary mt-3 min-h-[44px] w-full px-4 text-[14.5px]" data-testid="ask-parent-make">
          {busy ? "Making your link..." : "Ask a parent to pay"}
        </button>
        {err && (
          <p role="alert" className="mt-2 text-[13px] text-coral">
            {err}
          </p>
        )}
      </div>
    );
  }

  const text = shareMessage(made.url);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const share = async () => {
    try {
      await navigator.share({ title: "Unspool Plus", text });
      track("parent_pay_shared", "native");
    } catch {
      // Closed the share sheet: nothing to do.
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(made.url);
      setCopied(true);
      track("parent_pay_shared", "copy");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setErr("Couldn't copy. Press and hold the link to copy it.");
    }
  };
  const btn = "btn-secondary min-h-[44px] whitespace-nowrap px-2 text-[14px]";

  return (
    <div className="mt-4 rounded-[16px] border border-line p-4" data-testid="ask-parent-sheet">
      <div className="text-[14.5px] font-semibold text-ink">Send this link to a parent</div>
      <p className="mt-1 text-[13px] leading-snug text-muted">
        They see what Unspool is and the price, and pay on their phone. Plus turns on in your account as soon as they do.
      </p>
      <div className="mt-3 select-all break-all rounded-[10px] bg-paper px-3 py-2 font-mono text-[12px] text-ink" data-testid="ask-parent-url">
        {made.url}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {canShare && (
          <button type="button" onClick={share} className={`${btn} col-span-2 border-thread`} data-testid="ask-parent-share">
            Share link
          </button>
        )}
        <button type="button" onClick={copy} className={btn} data-testid="ask-parent-copy">
          {copied ? "Copied" : "Copy link"}
        </button>
        <a href={smsHref(text)} onClick={() => track("parent_pay_shared", "sms")} className={btn} data-testid="ask-parent-sms">
          Text message
        </a>
        <a href={whatsappHref(text)} target="_blank" rel="noopener noreferrer" onClick={() => track("parent_pay_shared", "whatsapp")} className={`${btn} col-span-2`} data-testid="ask-parent-whatsapp">
          WhatsApp
        </a>
      </div>
      <p className="mt-3 text-[12px] leading-snug text-muted">
        {made.name ? `They'll see you as “${made.name}”. ` : ""}We never email them or ask for their address. The link works for {PARENT_LINK_DAYS} days.
      </p>
      {err && (
        <p role="alert" className="mt-2 text-[13px] text-coral">
          {err}
        </p>
      )}
    </div>
  );
}
