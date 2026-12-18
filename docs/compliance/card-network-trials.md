# The card trial against card-network and California rules

Last checked: 17 Dec 2026, against the code at that date. Engineering checklist, not legal advice.

The trial (`src/lib/plans.ts` `TRIAL`): 1 day of Ultra's features, card required at Stripe Checkout
(`payment_method_collection: "always"`), then weekly Plus until cancelled. Because a card is collected, the Visa
and Mastercard trial rules apply. (They would not apply to a trial that collects no card.)

Sources: Stripe's summaries of the network rules (Visa trial FAQ, 2020; Mastercard recurring-billing guidance,
2022), Stripe's trial-compliance guide, and a law-firm summary of California's AB 2863 (in force 1 Jul 2025).

| Rule | Source | What Unspool does | Status |
|---|---|---|---|
| Clear terms and express consent before the card is taken: what the trial is, when it ends, amount and frequency after, how to cancel | Visa; Mastercard; California ARL | One line under every trial button (`src/components/billing/trial-terms.tsx:13`): "Card needed, $0 today. 1 day of Ultra free, then Plus at $X/week until you cancel. We'll email you before you're charged." Stripe Checkout shows its own trial and renewal wording and the "Start trial" button | Met, as far as the code shows. Checkout has no consent checkbox (see below) |
| Confirmation email right after sign-up, with the terms and how to cancel | Visa; Mastercard | `confirmation()` in `src/lib/trial-notice.ts:51`: end date and time, price after, how often it renews, how to cancel | Met. It doesn't say "charged today: $0.00"; Mastercard asks for a "transaction receipt" in that message |
| Reminder before the trial ends | Visa and Mastercard: only for trials longer than 7 days (Mastercard: 3 to 7 days before) | A reminder about 3 hours before (`SHORT_REMIND_MS`, `trial-notice.ts:19`) | Not required for a 1-day trial; sent anyway. Needed again if the trial ever goes past 7 days |
| Easy online cancellation | Visa; Mastercard; California (same channel as sign-up) | Profile, then Manage subscription, opens the Stripe portal with cancel on (`src/lib/stripe.ts:516` and `:604`, at period end, so a cancelled trial is never charged) | Met |
| A statement descriptor that stands out on the first charge after the trial | Visa | No manual `statement_descriptor` anywhere in `src/`; Stripe says it then appends `* TRIAL OVER` to the account or product descriptor | Probably met. Not checked: the account's descriptor, and how it works under Stripe Managed Payments |
| Receipt for each charge, with how to cancel | Mastercard; Stripe adds the trial and cancel link to payment emails when "successful payments" emails are on | Terms say "Stripe emails a receipt for each payment" | Not checked: a Stripe Dashboard setting |
| Confirmation when a subscription is cancelled (within 7 days) | Mastercard | Nothing in the app; maybe Stripe, depending on Dashboard settings | **Gap, unless Stripe sends it** |
| Reminder before a yearly renewal (billing 6+ months apart) | Mastercard | Nothing in the app. Terms promise "where the Law requires it, we will remind you before a yearly plan renews" | **Gap, unless Stripe's upcoming-renewal emails are on** |
| Keep proof of consent to the renewal terms for 3 years, or 1 year after the contract ends if longer | California ARL | Our `terms_acceptances` rows go when the account is deleted; Stripe keeps the customer, checkout and subscription records | Likely met through Stripe; confirm Stripe's retention |
| Annual reminder of the renewal terms | California ARL | Nothing in the app | **Gap** for subscriptions that run past a year |

## Suggested fixes (each needs the owner or the billing owner)

1. Stripe Dashboard, Billing, Subscriptions and emails: turn on receipts for successful payments, upcoming-renewal
   reminders for yearly plans, and emails for cancelled subscriptions if offered. Then re-check the three rows
   above.
2. Add "Charged today: $0.00" to the trial confirmation email (`src/lib/trial-notice.ts`, `confirmation()`).
3. A short "You've cancelled" email when `cancel_at_period_end` becomes true, saying the plan stays until the end
   date and no further charge will be made.
4. If Stripe Managed Payments allows it, turn on Checkout's Terms checkbox
   (`consent_collection.terms_of_service = "required"`). It is the clearest proof of express consent. Test on a test
   account first: Managed Payments already refuses `custom_text`.
