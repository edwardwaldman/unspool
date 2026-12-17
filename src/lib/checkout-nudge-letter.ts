import { letter, type Mail } from "./email-layout";
import { PLANS, TRIAL } from "./plans";

// The "No charge was made" email (sent by lib/checkout-nudge.ts). Kept apart so it can be previewed without the server.

/** The email itself (no address): also what the owner's previews show. */
export function nudgeLetter(link: string, unsubscribe?: string): Omit<Mail, "to"> {
  const ultra = PLANS[TRIAL.features].name;
  const after = PLANS[TRIAL.tier].name;
  const length = TRIAL.days === 1 ? "a day" : `${TRIAL.days} days`;
  return letter({
    subject: "No charge was made",
    preview: `Your free reels are still there, and the ${ultra} trial is still yours to try.`,
    // The plain brand banner: the trial one reads "Your free trial has started", which isn't true here.
    hero: "brand",
    heroAlt: "Unspool turns documents into reels",
    headline: "No charge was made",
    body: [
      "You opened the free trial checkout on Unspool but didn't finish, so nothing was charged. Your reels and free plan are just as you left them.",
      `If you'd still like to try ${ultra} free for ${length}: it's $0 today. Stripe asks for a card only so ${after} can carry on after the trial if you don't cancel, and we email you before you're ever charged. Cancel any time before it ends and you pay nothing.`,
    ],
    button: { label: `Try ${ultra} free`, url: link },
    after: ["Something got in the way? Just reply to this email and tell us. We read every one."],
    footer: "You're getting this because you started a free trial checkout at unspool.cc and didn't finish. We send this once.",
    unsubscribe,
  });
}
