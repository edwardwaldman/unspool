import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/ui/icons";
import { supabaseConfigured } from "@/lib/config";
import { finishParentCheckout } from "@/lib/parent-pay";
import { clientIpHash } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Thank you", robots: { index: false, follow: false }, referrer: "no-referrer" };

const SAY = {
  done: { title: "Paid. Thank you!", body: "Unspool Plus is on the account now. If Unspool is already open on their phone, a reload shows it." },
  processing: { title: "Thank you!", body: "Stripe is finishing the payment. Plus shows up on the account within a few minutes." },
  invalid: { title: "Nothing to show here", body: "If you've just paid, Stripe has your receipt details. Plus shows up on the account within a few minutes." },
  busy: { title: "Thank you!", body: "Plus shows up on the account within a few minutes." },
} as const;

/** Back from a payer's Stripe Checkout: the plan is put on the student's account now, in case the webhook is late. */
export default async function PayDonePage({ searchParams }: PageProps<"/pay/done">) {
  const cs = (await searchParams).cs;
  const state = supabaseConfigured && typeof cs === "string" ? await finishParentCheckout(cs, await clientIpHash()) : "invalid";
  const say = SAY[state];
  return (
    <main className="min-h-[100dvh] bg-paper px-4 pb-[max(32px,env(safe-area-inset-bottom))] pt-6 text-ink" data-testid="parent-pay-done">
      <div className="mx-auto w-full max-w-[440px]">
        <Wordmark size={22} />
        <h1 className="mt-10 font-display text-[30px] leading-[1.1]">{say.title}</h1>
        <p className="mt-3 text-[15px] leading-snug text-muted">{say.body}</p>
        <p className="mt-6 text-[13.5px] leading-snug text-muted">
          To cancel later, they open Unspool, go to Profile and tap Manage subscription. Questions?{" "}
          <a className="underline underline-offset-2" href="mailto:hello@unspool.cc">hello@unspool.cc</a>
        </p>
        <Link href="/" className="btn-secondary mt-6 px-5 py-2.5 text-[14px]">
          What is Unspool?
        </Link>
      </div>
    </main>
  );
}
