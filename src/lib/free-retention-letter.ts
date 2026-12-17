import { letter, type Mail } from "./email-layout";

// "Keep your reels": the notice a free account gets before its documents and reels are deleted under a free-plan
// storage rule. DRAFT (Dec 17 2026): nothing sends this yet and nothing deletes free accounts' reels. The Terms and
// Privacy Policy still say documents and reels are kept until the user deletes them, so both need the new rule, and
// the owner's yes, before any sender or cleanup step is added. Kept apart from the sender so it can be previewed
// without the server (scripts/free-retention-preview.mts).

/** Minimum notice before anything is deleted: the date shown is at least this many full days after the email. */
export const RETENTION_NOTICE_DAYS = 30;

/** Midnight US Eastern at the start of the day that leaves `days` full days after `sent`. */
export function deletionDate(sent: Date, days = RETENTION_NOTICE_DAYS): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(sent);
  const [y, m, d] = ymd.split("-").map(Number);
  // Noon UTC on the target calendar day, then back to that day's midnight in New York (handles daylight saving).
  const target = new Date(Date.UTC(y, m - 1, d + days + 1, 12));
  const offset = target.toLocaleString("en-US", { timeZone: "America/New_York", timeZoneName: "shortOffset" }).match(/GMT([+-]\d+)/)?.[1] ?? "-5";
  return new Date(Date.UTC(y, m - 1, d + days + 1, -Number(offset)));
}

const when = (at: Date) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
    .format(at)
    .replace(/, (\d+:\d+)/, " at $1");

/** The email itself (no address). `documents` is how many of the account's documents the rule would delete. */
export function retentionLetter(opts: { deleteAt: Date; documents: number; pricingUrl: string }): Omit<Mail, "to"> {
  const docs = opts.documents === 1 ? "your document and its reels" : `your ${opts.documents} documents and their reels`;
  const date = when(opts.deleteAt);
  return letter({
    subject: "Action needed: keep your Unspool reels",
    preview: `Your free plan reels are scheduled to be deleted. You have until ${date} US Eastern Time to keep them.`,
    hero: "brand",
    heroAlt: "Unspool turns documents into reels",
    headline: "Keep your reels",
    body: [
      `Your reels on the free plan are scheduled to be deleted under our free plan storage policy. This covers ${docs}. You have at least ${RETENTION_NOTICE_DAYS} full days after this email to keep them.`,
      "To keep them, move to any paid plan before the date below. Your documents and reels then stay for as long as your plan is active.",
    ],
    notice: {
      title: `Deletion will begin no earlier than ${date} US Eastern Time`,
      detail: "That's New York time, not necessarily your local time. Act before this deadline.",
    },
    tone: "alert",
    button: { label: "Keep my reels", url: opts.pricingUrl },
    after: [
      "If you do nothing, they'll be deleted on or after that date and can't be brought back. Your account stays open and you can keep using the free plan.",
      "Questions? Just reply to this email.",
    ],
    footer: `You're getting this because your Unspool account is on the free plan and has documents stored. We always send this notice at least ${RETENTION_NOTICE_DAYS} days before anything is deleted.`,
  });
}
