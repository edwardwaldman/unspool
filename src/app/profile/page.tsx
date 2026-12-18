import { SignOutButton } from "@/components/auth/sign-out-button";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ManageAccountButton } from "@/components/account/manage-account-button";
import { AppShell } from "@/components/shell/app-shell";
import { Suspense } from "react";
import { CheckoutReturn, SignInButtons } from "@/components/shell/account-actions";
import { BillingButton } from "@/components/shell/billing-button";
import { UsageMeter } from "@/components/billing/usage-meter";
import { supabaseConfigured } from "@/lib/config";
import { entitlementFor, usageFor } from "@/lib/credits";
import { approxMonthly, formatCents, nextTier, PLANS, TOPUP, TRIAL, FREE_REEL_INTERVAL_MIN } from "@/lib/plans";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Profile", robots: { index: false } };

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-4">
      <span className="label">{label}</span>
      <span className="text-right text-[15px]">{children}</span>
    </div>
  );
}

export default async function ProfilePage({ searchParams }: PageProps<"/profile">) {
  // Older password-reset links land here; the new-password form lives on /reset.
  if ((await searchParams).reset === "1") redirect("/reset");
  const viewer = supabaseConfigured ? await getViewer() : null;
  // The plan whose features the account has (entitlementFor): on the free trial that's Ultra, as the meter below and
  // every other screen say, so a trial shows "Ultra trial" and no upgrade. It used to read the billing tier (Plus on a
  // trial): "Plus trial", and an "Upgrade to Pro" that ended the free day at once and charged Pro, with fewer features.
  const ent = entitlementFor(viewer?.profile ?? null);
  const tier = ent.tier;
  const usage = viewer?.userId ? await usageFor(ent, viewer.profile, viewer).catch(() => null) : null;
  const up = nextTier(tier);
  // Plus's weekly price follows this account's price_week A/B arm (usageFor applies it; the checkout charges the same).
  const weekOf = (t: Exclude<typeof tier, "free">) => (t === "plus" ? (usage?.prices.plus.cents ?? PLANS.plus.priceCents) : PLANS[t].priceCents);
  return (
    <AppShell active="profile">
      <Suspense>
        <CheckoutReturn />
      </Suspense>
      <div className="mx-auto max-w-[520px] px-5 pt-10">
        <div className="label">Account</div>
        <h1 className="mt-2 font-display text-[35px] leading-none">Profile</h1>
        {!viewer?.userId ? (
          <div className="mt-8 border-t border-line pt-6">
            <p className="text-[16px]">You&apos;re not signed in.</p>
            <p className="mt-1 text-[14px] text-muted">Create a free account to unspool a document. Your first reel is free, then 1 every {FREE_REEL_INTERVAL_MIN} minutes.</p>
            <SignInButtons next="/profile" />
          </div>
        ) : (
          <div className="mt-8 border-t border-line">
            <Row label="Email">{viewer.email}</Row>
            <Row label="Plan">
              {PLANS[tier].name}
              {/* From the entitlement itself (usage.trialing is a copy of it), so a credits read that fails still says "trial". */}
              {ent.trialing && " trial"}
              {viewer.subscribed && viewer.profile?.current_period_end && (
                <span className="ml-2 font-mono text-[12px] text-muted">
                  {viewer.profile.subscription_status === "past_due" ? "payment due" : ent.trialing ? "trial ends" : "renews"}{" "}
                  {new Date(viewer.profile.current_period_end).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}
                </span>
              )}
            </Row>
            {usage && (
              <div className="mt-5">
                <UsageMeter usage={usage} />
              </div>
            )}
            <div className="mt-6 space-y-3">
              {usage?.trialEligible && (
                <div>
                  <BillingButton mode="trial" label="Try Ultra free" />
                  <p className="mt-2 text-center text-[12.5px] text-muted">Card needed, $0 today. {TRIAL.days === 1 ? "1 day" : `${TRIAL.days} days`} of Ultra, then {PLANS[TRIAL.tier].name} at {formatCents(weekOf(TRIAL.tier))}/week unless you cancel. We&apos;ll email you before you&apos;re charged.</p>
                </div>
              )}
              {up && (
                <div>
                  <BillingButton mode="subscribe" tier={up} label={`${tier === "free" ? "Get" : "Upgrade to"} ${PLANS[up].name}, ${formatCents(weekOf(up))}/week`} />
                  <p className="mt-2 text-center text-[12.5px] text-muted">
                    {PLANS[up].credits.toLocaleString("en-US")} reels a week ({approxMonthly(weekOf(up))})
                  </p>
                </div>
              )}
              <BillingButton mode="topup" label={`Top up ${TOPUP.credits} reels, ${formatCents(TOPUP.priceCents)}`} />
              {(viewer.subscribed || viewer.profile?.stripe_customer_id) && (
                <BillingButton mode="portal" label={viewer.subscribed ? "Manage subscription" : "Billing and receipts"} />
              )}
              <Link href="/studio" className="btn-secondary w-full py-3.5 text-[15px]">
                Your Studio
              </Link>
              <ManageAccountButton />
              <SignOutButton className="btn-secondary w-full py-3.5 text-[15px]" />
            </div>
          </div>
        )}
        <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-[13.5px] text-muted">
          <Link href="/about" className="hover:text-ink">How it works</Link>
          <Link href="/pricing" className="hover:text-ink">Pricing</Link>
          <Link href="/privacy" className="hover:text-ink">Privacy</Link>
          <Link href="/terms" className="hover:text-ink">Terms</Link>
        </div>
      </div>
    </AppShell>
  );
}
