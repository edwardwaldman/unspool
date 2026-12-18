import { letter, type Mail } from "./email-layout";

// "Keep your reels": the notice a free account gets before some of its documents and reels are deleted under the free
// plan storage rules below. DRAFT (Dec 17 2026): nothing sends this yet and nothing deletes free accounts' reels. The
// owner chose the three rules on Dec 17; the Terms and Privacy Policy wording for them is on this branch, unpublished.
// Kept apart from the sender so it can be previewed without the server (scripts/free-retention-preview.mts).

/** The free plan storage rules (owner, Dec 17 2026). A document is deleted when any one of them applies. */
export const FREE_STORAGE = {
  /** A free account keeps only its newest this-many documents. */
  keepNewest: 3,
  /** Each free document is kept this many days after it's made. */
  keepDays: 60,
  /** A free account that hasn't signed in for this many days loses all its documents. */
  inactiveDays: 90,
};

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

const quote = (t: string) => `\u201c${t.replace(/\s+/g, " ").trim().slice(0, 80)}\u201d`;

/** "“A”, “B” and 2 more": the documents' titles, at most three named. */
function titles(names: string[]) {
  const shown = names.slice(0, 3).map(quote);
  const more = names.length - shown.length;
  if (more > 0) return `${shown.join(", ")} and ${more} more`;
  return shown.length > 1 ? `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}` : shown[0];
}

/** The email itself (no address). `documents` are the titles of the account's documents the rules would delete. */
export function retentionLetter(opts: { deleteAt: Date; documents: string[]; pricingUrl: string }): Omit<Mail, "to"> {
  const n = opts.documents.length;
  const what = n === 1 ? `1 document and its reels: ${titles(opts.documents)}` : `${n} documents and their reels: ${titles(opts.documents)}`;
  const date = when(opts.deleteAt);
  const { keepNewest, keepDays, inactiveDays } = FREE_STORAGE;
  return letter({
    subject: "Action needed: keep your Unspool reels",
    preview: `Some of your free plan reels are scheduled to be deleted. You have until ${date} US Eastern Time to keep them.`,
    hero: "brand",
    heroAlt: "Unspool turns documents into reels",
    headline: "Keep your reels",
    body: [
      `Some of your reels are scheduled to be deleted under our free plan storage policy. This covers ${what}. You have at least ${RETENTION_NOTICE_DAYS} full days after this email to keep them.`,
      "To keep them, move to any paid plan before the date below. Your documents and reels then stay for as long as your plan is active.",
    ],
    notice: {
      title: `Deletion will begin no earlier than ${date} US Eastern Time`,
      detail: "That's New York time, not necessarily your local time. Act before this deadline.",
    },
    tone: "alert",
    button: { label: "Keep my reels", url: opts.pricingUrl },
    after: [
      `On the free plan, each account keeps its ${keepNewest} newest documents, each document is kept for ${keepDays} days after it's made, and an account that hasn't signed in for ${inactiveDays} days loses all of them.`,
      "If you do nothing, these will be deleted on or after that date and can't be brought back. Your account stays open and you can keep using the free plan.",
      "Questions? Just reply to this email.",
    ],
    footer: `You're getting this because your Unspool account is on the free plan and has documents stored. We always send this notice at least ${RETENTION_NOTICE_DAYS} days before anything is deleted.`,
  });
}
