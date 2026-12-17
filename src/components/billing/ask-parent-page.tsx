import Link from "next/link";
import { Wordmark } from "@/components/ui/icons";
import type { ParentView } from "@/lib/parent-pay";
import { PARENT_LINK_DAYS, shortDate } from "@/lib/parent-pay-shared";
import { formatCents, PLANS, TRIAL } from "@/lib/plans";

// What a payer sees at /pay/<code> (app/pay/[code]/page.tsx): the offer for a live link, or why there's nothing to pay.

/** Why the button sent the payer back (app/api/parent-pay/checkout/route.ts). */
export const PAY_BACK: Record<string, string> = {
  busy: "Too many tries from this network. Wait a few minutes, then try again.",
  unavailable: "Payments aren't available right now. Try again in a few minutes.",
};

/** The other ways a link can be: none of them says anything about the student. */
const STATES: Record<Exclude<ParentView["state"], "ok">, { title: string; body: string }> = {
  off: { title: "This link isn't active", body: "Paying by link isn't available right now. Nothing has been charged." },
  busy: { title: "Too many tries", body: "Wait a few minutes, then reload this page." },
  invalid: { title: "This link doesn't work", body: "Check that the whole link was copied, or ask for a new one." },
  expired: { title: "This link has expired", body: `Links work for ${PARENT_LINK_DAYS} days. Ask for a new one if you'd still like to pay.` },
  paid: { title: "Already paid", body: "This link has been used, so there's nothing more to pay. Thank you!" },
  has_plan: { title: "Nothing to pay", body: "This account already has a plan, so there's nothing to pay here." },
};

export function ParentPayPage({ code, view, note }: { code: string; view: ParentView; note?: string }) {
  return (
    <main className="min-h-[100dvh] bg-paper px-4 pb-[max(32px,env(safe-area-inset-bottom))] pt-6 text-ink" data-testid="parent-pay">
      <div className="mx-auto w-full max-w-[440px]">
        <Wordmark size={22} />
        {view.state === "ok" ? <Offer code={code} view={view} note={note} /> : <Other {...STATES[view.state]} />}
        <p className="mt-10 text-center text-[12.5px] text-muted">
          Questions? <a className="underline underline-offset-2" href="mailto:hello@unspool.cc">hello@unspool.cc</a> ·{" "}
          <Link className="underline underline-offset-2" href="/terms">
            Terms
          </Link>{" "}
          ·{" "}
          <Link className="underline underline-offset-2" href="/privacy">
            Privacy
          </Link>
        </p>
      </div>
    </main>
  );
}

function Other({ title, body }: { title: string; body: string }) {
  return (
    <section className="mt-10" data-testid="parent-pay-state">
      <h1 className="font-display text-[30px] leading-[1.1]">{title}</h1>
      <p className="mt-3 text-[15px] leading-snug text-muted">{body}</p>
      <Link href="/" className="btn-secondary mt-6 px-5 py-2.5 text-[14px]">
        What is Unspool?
      </Link>
    </section>
  );
}

function Offer({ code, view, note }: { code: string; view: Extract<ParentView, { state: "ok" }>; note?: string }) {
  const { name, trial, cents, expiresAt } = view;
  const price = formatCents(cents);
  const plus = PLANS.plus;
  const one = TRIAL.days === 1;
  const days = one ? "1 day" : `${TRIAL.days} days`;
  // "the free day ends" / "the free days end"
  const freeEnd = one ? "the free day ends" : `the ${days} free end`;
  return (
    <>
      <div className="label mt-8">A request from {name}</div>
      <h1 className="mt-2 font-display text-[31px] leading-[1.08]">
        {name} asked you to pay for Unspool {plus.name}
      </h1>
      <p className="mt-3 text-[15px] leading-snug text-muted">
        Unspool is a study app. {name} uploads class notes, a chapter or a photo of a page, and Unspool turns it into short narrated video lessons, each with a
        quick quiz question.
      </p>

      <section className="mt-6 rounded-[18px] border border-line bg-surface p-5" aria-label="What you'd pay for" data-testid="parent-pay-offer">
        <div className="text-[13px] font-semibold text-muted">
          Unspool {plus.name}, for {name}&apos;s account
        </div>
        {trial ? (
          <>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-[34px] leading-none">$0</span>
              <span className="text-[14px] text-muted">today</span>
            </div>
            <p className="mt-1 text-[14.5px]">
              then <strong>{price} a week</strong> after {one ? "a free day" : `${days} free`}
            </p>
          </>
        ) : (
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-[34px] leading-none">{price}</span>
            <span className="text-[14px] text-muted">a week</span>
          </div>
        )}
        <ul className="mt-4 space-y-1.5 text-[14px] leading-snug">
          <li>· {plus.credits} new video lessons a week</li>
          <li>· Documents up to {plus.maxPages} pages</li>
          <li>· No watermark on the videos</li>
          {trial && (
            <li>
              · {one ? "The free day includes" : `The ${days} free include`} every {PLANS[TRIAL.features].name} feature
            </li>
          )}
        </ul>
      </section>

      <section className="mt-5 space-y-2.5 text-[13.5px] leading-snug text-muted" aria-label="The terms" data-testid="parent-pay-terms">
        {trial ? (
          <>
            <p>
              <span className="text-ink">Today you pay $0.</span> Stripe asks for a card now. After {days}, the plan becomes {plus.name} at {price} a week, charged
              to your card every week until it&apos;s cancelled. Cancel before {freeEnd} and nothing is charged.
            </p>
            <p>One free trial per card: if this card has had an Unspool trial before, the first week ({price}) is charged today instead.</p>
            <p>
              Unspool emails {name} a reminder before {freeEnd}.
            </p>
          </>
        ) : (
          <p>
            <span className="text-ink">{price} is charged today</span>, then again every week until it&apos;s cancelled.
          </p>
        )}
        <p>
          To cancel, {name} opens Unspool, goes to Profile and taps Manage subscription, or you can email hello@unspool.cc. Cancelling stops the next charge; a
          week already paid for runs to its end.
        </p>
        <p>Your card pays for {name}&apos;s plan from then on: if {name} moves to a bigger plan later, the difference is charged to it too.</p>
        <p>You&apos;ll see the total at Stripe before you pay. Unspool doesn&apos;t see your card and won&apos;t email you.</p>
      </section>

      {note && (
        <p role="alert" className="mt-5 text-[13.5px] text-coral" data-testid="parent-pay-note">
          {note}
        </p>
      )}

      <form method="post" action="/api/parent-pay/checkout" className="mt-6">
        <input type="hidden" name="code" value={code} />
        <button type="submit" className="btn-primary min-h-[52px] w-full px-5 text-[16px]" data-testid="parent-pay-button">
          {trial ? "Continue: $0 today" : `Continue to pay ${price}`}
        </button>
      </form>
      <p className="mt-2.5 text-center text-[12.5px] text-muted">Secure checkout by Stripe</p>

      <p className="mt-6 text-[12.5px] leading-snug text-muted">
        This link is only for {name}&apos;s account and works until {shortDate(expiresAt)}. Not expecting it? You can ignore it: nothing is charged unless you pay.
      </p>
    </>
  );
}
