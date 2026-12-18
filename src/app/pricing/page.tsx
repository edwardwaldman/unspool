import Link from "next/link";
import type { Metadata } from "next";
import { BillingButton } from "@/components/shell/billing-button";
import { MarketingPage } from "@/components/shell/marketing-page";
import { PricingTable } from "@/components/billing/pricing-table";
import { DealBanner } from "@/components/billing/deal-banner";
import { PlusWeekPrice } from "@/components/billing/plus-price";
import { formatCents, FREE_REEL_INTERVAL_MIN, FREE_REELS_PER_DAY, PLANS, TOPUP, TRIAL } from "@/lib/plans";
import { onSite } from "@/components/analytics/site";

export const metadata: Metadata = onSite({
  title: "Pricing",
  description: "Unspool plans: start free with one document, or pick Plus, Pro or Ultra for more reels every week. Yearly plans save the most.",
  alternates: { canonical: "/pricing" },
  openGraph: { url: "/pricing", title: "Unspool pricing", description: "Start free with one document. Plus, Pro and Ultra for more reels every week.", siteName: "Unspool", type: "website", images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Unspool — One document into reels" }] },
});


export default function PricingPage() {
  return (
    <MarketingPage>
      <section className="pt-16">
        <div className="label">Pricing</div>
        <h1 className="mt-3 max-w-[640px] font-display text-[45px] leading-[0.98] sm:text-[58px]">
          Plans for every <em className="text-thread">reading list.</em>
        </h1>
        <p className="mt-5 max-w-[560px] text-[16px] text-ink/80">
          Free gets 1 document: its first reel, then 1 more every {FREE_REEL_INTERVAL_MIN} minutes, up to {FREE_REELS_PER_DAY} a day. Paid plans bill weekly, or yearly for less,
          in reel credits: 1 credit is 1 reel, and a document uses one credit per reel it plans. Credits reset every week, on yearly plans too.
        </p>
        <DealBanner />
      </section>

      <PricingTable />

      <section className="mt-10 flex flex-wrap items-center justify-between gap-6 rounded-[22px] border border-line p-6">
        <div>
          <div className="label">Enterprise</div>
          <p className="mt-2 max-w-[560px] text-[14.5px] text-ink/85">
            For teams training a lot of people: everything in Ultra, a reel volume agreed with you, billed by invoice. Custom pricing.
          </p>
        </div>
        <Link href="/teams#enterprise" className="inline-flex min-h-[46px] items-center rounded-full border border-ink px-6 text-[15px] font-semibold hover:bg-ink hover:text-paper">
          Request a demo
        </Link>
      </section>

      <section className="mt-10 grid gap-px overflow-hidden rounded-[22px] border border-line bg-line md:grid-cols-2">
        <div className="bg-paper p-6">
          <div className="label">Top-up</div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-[34px] leading-none">{formatCents(TOPUP.priceCents)}</span>
            <span className="text-[14px] text-muted">once</span>
          </div>
          <p className="mt-2 text-[14px] text-ink/85">+{TOPUP.credits} reel credits on any plan, including Free. They never expire and are used after your weekly credits.</p>
          <div className="mt-5">
            <BillingButton mode="topup" label={`Buy ${TOPUP.credits} credits`} />
          </div>
        </div>
        <div className="bg-paper p-6">
          <div className="label">Try it free</div>
          <p className="mt-3 text-[14px] text-ink/85">
            {TRIAL.days === 1 ? "One day" : `${TRIAL.days} days`} of Ultra free, one per account (up to {TRIAL.maxReels} reels). Card required, $0 today; it becomes {PLANS[TRIAL.tier].name} at{" "}
            <PlusWeekPrice />/week unless you cancel before it ends. We&apos;ll email you before you&apos;re charged.
          </p>
          <div className="mt-5">
            <BillingButton mode="trial" label="Try Ultra free" />
          </div>
        </div>
      </section>
      <p className="mt-6 text-[13px] text-muted">
        Prices in USD, billed weekly or yearly (yearly shows its price per week). Monthly figures are approximate (52 weeks ÷ 12). Upgrade anytime: you pay the difference for the rest of your period at once. Downgrades start at the end of the period you&apos;ve paid for. All payments are final, no refunds. A reel
        that fails for good gives its credit back. Payments by Stripe; we never see your card.
      </p>
    </MarketingPage>
  );
}
