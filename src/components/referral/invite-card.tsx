"use client";

import { Check, Copy, Gift, Share2, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReferralSummary } from "@/lib/referral-code";
import { track } from "../analytics/track";
import { toast } from "../ui/toast";

const DISMISS = "unspool_invite_card_dismissed";
/** Rewards this browser has already announced (as the inviter, plus 1 once this account's own invite paid). */
const SEEN = "unspool_referral_rewards_seen";

/**
 * The Studio card: "Invite a friend: you both get N free reels", with the account's own link to copy or share.
 * Nothing at all while referrals are off, in the referrals A/B test's control arm, or signed out. Never shown on a paywall.
 */
export function InviteCard() {
  const [s, setS] = useState<ReferralSummary | null>(null);
  const [hidden, setHidden] = useState(true);
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/api/referral", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<ReferralSummary & { fresh?: { key: string; variant: string }[] }>) : null))
      .then((d) => {
        // The referrals A/B test's first exposure (either arm), for the visit log, as /api/exp does for the others.
        for (const f of d?.fresh ?? []) track("exp", `${f.key}:${f.variant}`);
        if (!live || !d?.enabled) return;
        setS(d);
        setCanShare(typeof navigator.share === "function");
        let dismissed = false;
        let seen = 0;
        try {
          dismissed = localStorage.getItem(DISMISS) === "1";
          seen = Number(localStorage.getItem(SEEN)) || 0;
        } catch {}
        setHidden(dismissed);
        // A reward paid since this browser last looked: say so once (even with the card dismissed), and log it.
        const total = d.rewarded + (d.invited === "rewarded" ? 1 : 0);
        if (total > seen) {
          track("referral_rewarded", total);
          toast(d.invited === "rewarded" && seen === 0 && d.rewarded === 0 ? `Your invite paid off: ${d.reward} free reels are yours` : `A friend made their first reel: you both got ${d.reward} free reels`, 4500);
          try {
            localStorage.setItem(SEEN, String(total));
          } catch {}
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(t);
  }, [copied]);
  if (!s?.enabled || hidden) return null;
  const text = `Unspool turns notes into short study reels. Make one with my link and we both get ${s.reward} free reels.`;
  const full = s.monthlyCap > 0 && s.rewardedThisMonth >= s.monthlyCap;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(s.url);
      setCopied(true);
    } catch {
      toast("Couldn't copy. Select the link and copy it.");
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: "Unspool", text, url: s.url });
    } catch {
      // Closed the share sheet: nothing to do.
    }
  };
  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(DISMISS, "1");
    } catch {}
  };
  return (
    <section className="relative flex items-start gap-3 rounded-[20px] border border-line bg-surface p-4" data-testid="invite-card">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-thread text-[#08110e]" aria-hidden>
        <Gift size={20} strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1 pr-8">
        <div className="text-[15px] font-semibold text-ink">Invite a friend: you both get {s.reward} free reels</div>
        <p className="mt-1 text-[13px] leading-snug text-muted">
          {full
            ? `You've had this month's ${s.monthlyCap} invite rewards. Friends can still join with your link; rewards start again next month.`
            : "Once they make a new account with your link and their first reel is made."}
          {s.rewarded > 0 && ` ${s.rewarded} ${s.rewarded === 1 ? "friend has" : "friends have"} joined so far.`}
          {s.waiting > 0 && ` ${s.waiting} waiting for their first reel.`}
        </p>
        {s.invited === "waiting" && <p className="mt-1 text-[13px] leading-snug text-ink">You joined through an invite: your {s.reward} free reels come with your first reel.</p>}
        <div className="mt-3 flex">
          <input
            readOnly
            value={s.url}
            aria-label="Your invite link"
            onFocus={(e) => e.currentTarget.select()}
            className="field min-w-0 flex-1 rounded-r-none px-3 py-2 font-mono text-[12px]"
            data-testid="invite-url"
          />
          <button type="button" onClick={copy} aria-live="polite" className="-ml-px flex shrink-0 items-center gap-1.5 rounded-r-[12px] bg-ink px-3.5 text-[13.5px] font-semibold text-paper hover:opacity-90" data-testid="invite-copy">
            {copied ? <Check size={15} strokeWidth={2.4} aria-hidden /> : <Copy size={15} strokeWidth={2.2} aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        {canShare && (
          <button type="button" onClick={share} className="mt-2 inline-flex min-h-[40px] items-center gap-2 rounded-full border border-line px-4 text-[14px] font-semibold text-ink hover:border-thread" data-testid="invite-share">
            <Share2 size={15} strokeWidth={2.2} aria-hidden /> Share invite
          </button>
        )}
      </div>
      <button type="button" onClick={dismiss} aria-label="Hide invite card" className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full text-muted hover:text-ink">
        <X size={17} strokeWidth={2} aria-hidden />
      </button>
    </section>
  );
}
