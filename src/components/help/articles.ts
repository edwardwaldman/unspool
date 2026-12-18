import { ACCEPTED_EXTENSIONS, LIMITS, MAX_FILE_BYTES } from "@/lib/config";
import { STRIKE_DAYS, STRIKE_LIMIT } from "@/lib/moderation";
import { FREE_REEL_INTERVAL_MIN, FREE_REELS_PER_DAY, PAID_TIERS, PLANS, TRIAL, TRIAL_PAGES_MESSAGE, maxWordsFor, type Tier } from "@/lib/plans";
import { PASTE_MIN_WORDS, PROMPT_MAX_CHARS } from "@/lib/prompt-text";
import { LONG_TRIAL_REMINDER_HOURS, SCAN_MAX_MB, SCAN_MAX_PAGES, SHORT_TRIAL_HOURS, SHORT_TRIAL_REMINDER_HOURS, VISIT_LOG_DAYS } from "./facts";

// The help center's articles, as data: the pages render them and their FAQPage structured data is built from the
// same text, so what search engines read is exactly what's on the page. Every fact comes from the code (plans.ts,
// config.ts, the checkout, billing and account components, the Terms and the Privacy Policy). Numbers come from the
// constants; the few that exist only as literals elsewhere are mirrored in ./facts.ts, and help-content.test.mts
// checks those, every quote from the Terms and every app message quoted here against their source files.
//
// Inline markup in text: [label](/href) is a link and **text** is bold (a button or menu name).

/** Sections of the Terms this center quotes, by their anchor on /terms (titles as the Terms' contents list them). */
export const TERMS_SECTIONS = {
  "auto-renewal": "Automatic renewal and how to cancel",
  trials: "The free trial",
  credits: "Credits and top-ups",
  billing: "Payments, failed payments and billing errors",
  refunds: "No refunds",
  chargebacks: "Chargebacks, reversed payments and disputes",
} as const;
export type TermsSection = keyof typeof TERMS_SECTIONS;

export type Block =
  /** A paragraph. */
  | { p: string }
  /** Numbered steps. */
  | { steps: string[] }
  /** A bulleted list. */
  | { list: string[] }
  /** Words quoted exactly from the Terms of Service. */
  | { quote: string; terms: TermsSection }
  /** A message the app shows, exactly as the code writes it; `src` is where. Parts are joined with "…" where the app fills in a value. */
  | { says: string | string[]; src: string }
  /** A small table. */
  | { table: { head: string[]; rows: string[][] } };

export type Question = { id: string; q: string; a: Block[] };

export type Article = {
  slug: string;
  /** The small label above the title, and the group on the help center's front page. */
  label: string;
  /** The page title and H1. */
  title: string;
  /** One line for the help center's front page. */
  summary: string;
  /** Meta description. */
  description: string;
  intro: string;
  questions: Question[];
};

const EMAIL = "hello@unspool.cc";
const MAIL = `[${EMAIL}](mailto:${EMAIL})`;
const n = (v: number) => v.toLocaleString("en-US");
const name = (t: Tier) => PLANS[t].name;

const TRIAL_FEATURES = name(TRIAL.features);
const TRIAL_BECOMES = name(TRIAL.tier);
const TRIAL_LENGTH = TRIAL.days === 1 ? "1 day" : `${TRIAL.days} days`;
const TRIAL_LENGTH_ADJ = `${TRIAL.days}-day`;
/** When the reminder goes, the way src/lib/trial-notice.ts picks it. */
const REMINDER_LEAD =
  TRIAL.days * 24 <= SHORT_TRIAL_HOURS
    ? `about ${SHORT_TRIAL_REMINDER_HOURS} hours`
    : LONG_TRIAL_REMINDER_HOURS === 24
      ? "about a day"
      : `about ${LONG_TRIAL_REMINDER_HOURS} hours`;
const MAX_MB = Math.round(MAX_FILE_BYTES / (1024 * 1024));
const PAID_NAMES = `${PAID_TIERS.slice(0, -1).map(name).join(", ")} and ${name(PAID_TIERS[PAID_TIERS.length - 1])}`;
/** The most pages of a scan each plan reads (its page limit, capped for scans). */
const scanPages = (t: Tier) => Math.min(PLANS[t].maxPages, SCAN_MAX_PAGES);

/** "PDF (.pdf)", "Word documents (.docx)"… from the accepted extensions, so a new type shows up here by itself. */
const KINDS: { label: string; exts: string[]; note?: string }[] = [
  { label: "PDF", exts: ["pdf"], note: ", including scanned PDFs" },
  { label: "Word documents", exts: ["docx"] },
  { label: "PowerPoint slides", exts: ["pptx"] },
  { label: "Plain text and Markdown", exts: ["txt", "md"] },
  { label: "Photos of notes or pages", exts: ["png", "jpg", "jpeg", "webp"] },
];
export function fileTypeLines(accepted: readonly string[] = ACCEPTED_EXTENSIONS): string[] {
  const known = new Set(KINDS.flatMap((k) => k.exts));
  const lines = KINDS.map((k) => ({ ...k, exts: k.exts.filter((e) => accepted.includes(e)) }))
    .filter((k) => k.exts.length > 0)
    .map((k) => `${k.label} (${k.exts.map((e) => `.${e}`).join(", ")})${k.note ?? ""}`);
  const other = accepted.filter((e) => !known.has(e));
  return other.length ? [...lines, `Also ${other.map((e) => `.${e}`).join(", ")} files`] : lines;
}

/** Where cancel lives, as the app does it (account-modal.tsx SubscriptionLink, app-shell.tsx, account-menu.tsx, profile page). */
const CANCEL_STEPS = [
  "Sign in and go to your Studio, then open **Manage account**: on a phone or iPad, tap the menu (☰) at the top and choose **Manage account**; on a computer, click **Account** at the top of the page.",
  "Tap **Manage or cancel subscription** at the bottom. It opens Stripe's secure billing page for your account.",
  "Choose to cancel your subscription, and confirm. Stripe may ask why you're leaving first.",
];
const CANCEL_PROFILE = "You can also go to [unspool.cc/profile](/profile) and tap **Manage subscription**: it opens the same billing page. The links in our trial emails go there too.";

const freeTrial: Article = {
  slug: "free-trial",
  label: "Billing",
  title: "How the free trial works",
  summary: `${TRIAL_LENGTH} of ${TRIAL_FEATURES} for $0: what you get, when the charge happens and how to cancel.`,
  description: `Unspool's free trial: ${TRIAL_LENGTH} of ${TRIAL_FEATURES} for $0. A card is needed, we email you before any charge, and you can cancel online in a few taps.`,
  intro: `The free trial gives you ${TRIAL_LENGTH} of ${TRIAL_FEATURES}'s features for $0. A card is needed to start it, and unless you cancel before it ends, it turns into a weekly ${TRIAL_BECOMES} subscription. Here is exactly how it works.`,
  questions: [
    {
      id: "card",
      q: "Do I need a card for the free trial?",
      a: [
        { p: "Yes. To start the trial you add a payment method on Stripe's secure checkout page, such as a card or Cash App Pay (whichever checkout offers you). Unspool never sees or stores your card number." },
        { p: "You pay $0 today: nothing is charged when the trial starts." },
      ],
    },
    {
      id: "what-you-get",
      q: "What do I get during the trial?",
      a: [
        { p: `${TRIAL_LENGTH} with ${TRIAL_FEATURES}'s features and no watermark on your videos, within the trial's limits:` },
        {
          list: [
            `up to ${TRIAL.maxReels} reels;`,
            `documents up to ${TRIAL.maxPages} pages (a longer one is turned down rather than cut short, so upload a shorter part);`,
            `up to ${LIMITS.trialUploadsPerDay} uploads a day.`,
          ],
        },
      ],
    },
    {
      id: "when-charged",
      q: "When will I be charged?",
      a: [
        { p: `When the trial ends, ${TRIAL.days === 1 ? "1 day (24 hours)" : `${TRIAL.days} days`} after you start it. Your confirmation email gives the exact date and time, and your profile shows the day.` },
        { p: `Unless you cancel before then, the trial becomes ${TRIAL_BECOMES} at its weekly price, plus any tax, charged to the payment method you added, and it then renews every week until you cancel. The price is on the [pricing page](/pricing) and on the checkout page before you start.` },
        { p: `The trial has ${TRIAL_FEATURES}'s features but turns into ${TRIAL_BECOMES}, which has fewer. Compare them on the [pricing page](/pricing).` },
      ],
    },
    {
      id: "reminder",
      q: "Will you remind me before I'm charged?",
      a: [
        { p: "Yes. We send two emails to the address on your Unspool account:" },
        {
          list: [
            "a confirmation when the trial starts, with the date and time it ends, the price that will be charged and how to cancel;",
            `a reminder ${REMINDER_LEAD} before the trial ends.`,
          ],
        },
        { p: "They're notices about your subscription, so they arrive even if you unsubscribed from our announcements. Email can be delayed or land in spam, so don't count on it: the trial ends, and the first charge is made, at the time shown at checkout and in the confirmation, whether or not the reminder reaches you." },
        { p: "Already canceled? Then you won't be charged, even if a reminder still arrives." },
      ],
    },
    {
      id: "cancel-trial",
      q: "How do I cancel the trial?",
      a: [
        { steps: CANCEL_STEPS },
        { p: "Cancel before the trial ends and you won't be charged anything. You keep the trial until it ends; it just doesn't turn into a paid plan. More in [How to cancel](/help/cancel)." },
      ],
    },
    {
      id: "one-trial",
      q: "Can I get another free trial?",
      a: [
        { p: "No. There's one free trial per account, for accounts that have never had a trial or a subscription. Each card, and each Cash App account, can start one free trial across all accounts: if yours was already used for one, the trial ends straight away and the first week is charged." },
      ],
    },
    {
      id: "switch-during-trial",
      q: "What if I pick a different plan during the trial?",
      a: [{ p: "Switching plans during the free trial ends the trial, and the new plan is charged then." }],
    },
  ],
};

const cancel: Article = {
  slug: "cancel",
  label: "Billing",
  title: "How to cancel",
  summary: "Cancel a plan or free trial online in a few taps, and what happens after.",
  description: "Cancel an Unspool subscription or free trial online in a few taps: where the button is, what happens after you cancel, and what doesn't cancel it.",
  intro: "You can cancel online at any time, in a few taps, from inside the app. Canceling stops future charges, and you keep your plan until the end of the time you've paid for.",
  questions: [
    {
      id: "how",
      q: "How do I cancel my subscription or trial?",
      a: [{ steps: CANCEL_STEPS }, { p: CANCEL_PROFILE }],
    },
    {
      id: "after",
      q: "What happens after I cancel?",
      a: [
        { p: "Nothing more is charged, unless you subscribe again. Your plan and its credits stay until the end of the period you've already paid for (or the end of your free trial); then it ends and doesn't renew." },
        { p: "Canceling stops future charges only. Nothing already paid is refunded, including the rest of the current week or year: see [Refunds](/help/refunds)." },
        { p: "Your documents and reels stay in your account. Reels made after your plan ends follow the free plan's rules." },
      ],
    },
    {
      id: "what-doesnt-cancel",
      q: "Does deleting the app, signing out or deleting my account cancel it?",
      a: [
        { p: "No. Deleting the app or a bookmark, signing out, not using Unspool or deleting a document doesn't cancel a subscription." },
        { p: "And while a trial or plan can still charge you, the app won't delete your account: cancel in the billing page first, then delete the account from **Manage account**." },
      ],
    },
    {
      id: "by-email",
      q: "Can I cancel by email instead?",
      a: [{ p: `Yes. Email ${MAIL} from the address on your account and ask us to cancel, and we'll do it as soon as we reasonably can. Canceling yourself in the billing page is faster and takes effect straight away.` }],
    },
    {
      id: "switch",
      q: "Can I switch plans instead of canceling?",
      a: [{ p: "Yes, from the [pricing page](/pricing). An upgrade starts straight away and you pay the difference for the rest of your period; a downgrade starts at the end of the period you've paid for. Stripe shows the exact amount before you confirm. Switching during a free trial ends the trial, and the new plan is charged then." }],
    },
    {
      id: "receipts",
      q: "Where are my receipts and my renewal date?",
      a: [{ p: "Stripe emails a receipt for each payment. The billing page (**Manage or cancel subscription** in **Manage account**, or **Manage subscription** on your profile) shows your next renewal date, your payment history and your invoices, and lets you update your card and your billing email." }],
    },
  ],
};

const refunds: Article = {
  slug: "refunds",
  label: "Billing",
  title: "Refunds",
  summary: "Our refund policy, quoted word for word from the Terms.",
  description: "Unspool's refund policy, quoted word for word from the Terms of Service: all payments are final, apart from the exceptions the Terms list.",
  intro: "This page quotes our [Terms of Service](/terms#refunds) word for word, so there's no gap between what we say here and what applies. If the two ever differ, the Terms apply.",
  questions: [
    {
      id: "refund",
      q: "Can I get a refund?",
      a: [{ quote: "No refunds. All payments are final and non-refundable. We do not give refunds, partial refunds, credits or exchanges, for any reason, unless the Law where you live requires us to.", terms: "refunds" }],
    },
    {
      id: "covers",
      q: "What does the no-refund rule cover?",
      a: [
        { quote: "This covers every payment on Unspool, including:", terms: "refunds" },
        { quote: "Subscriptions. Weekly and yearly plans, including the current period after you cancel, unused weeks, partial periods, renewals you forgot to cancel, and periods in which you didn’t use the Service. Canceling only stops future charges.", terms: "refunds" },
        { quote: "Top-ups and credits. Used or unused. Credits have no cash value and can’t be exchanged for money. A reel that fails to generate gives its credit back automatically; that is a credit, not a refund.", terms: "refunds" },
        { quote: "Free trials that convert. If you don’t cancel before the trial ends, the first charge is final.", terms: "refunds" },
        { quote: "Dissatisfaction with output. Reels you don’t like, that contain mistakes, that were blocked by the content rules, or that don’t cover your whole document. You can see a free reel before paying, and AI output is never guaranteed", terms: "refunds" },
        { quote: "Plan changes, account deletion and account closure. Downgrading (which takes effect at the end of the period you have paid for), deleting your account, or having it suspended or closed for breaking these Terms doesn’t entitle you to a refund or a credit.", terms: "refunds" },
        { quote: "Limits and changes to the Service. Hitting a daily, network or fair-use limit; uploads paused under the content rules; changes to features, limits, models, voices, formats or prices; temporary outages; or the Service shutting down.", terms: "refunds" },
      ],
    },
    {
      id: "exceptions",
      q: "Are there any exceptions?",
      a: [
        { quote: "The only exceptions are a refund the Law requires and correcting our own billing error", terms: "refunds" },
        { quote: `Nothing in these Terms takes away a right you have under the consumer law that applies to you and can’t be waived (for example, certain statutory rights of consumers in the European Union or the United Kingdom). If such a right applies, we will honor it to the extent the Law requires and no further. To make a claim under such a right, email ${EMAIL} from the address on your account with the date of the charge.`, terms: "refunds" },
      ],
    },
    {
      id: "billing-error",
      q: "I was charged twice, or the wrong amount. What do I do?",
      a: [
        { quote: "If we charge you more than the price shown because of our own billing error (for example, twice for the same thing), we will correct that charge.", terms: "billing" },
        { quote: `To the extent the Law allows, you must tell us about a suspected billing error within 60 days of the charge, at ${EMAIL}, so we can look into it.`, terms: "billing" },
      ],
    },
    {
      id: "rest-of-period",
      q: "If I cancel, do I get the rest of my week or year back?",
      a: [
        { quote: "Canceling stops future charges only. Nothing already paid is refunded or credited, including for the rest of the current Billing Period", terms: "auto-renewal" },
        { p: "How to cancel, step by step: [How to cancel](/help/cancel)." },
      ],
    },
    {
      id: "failed-reel",
      q: "A reel failed. Do I lose the credit?",
      a: [{ quote: "If a reel fails to generate for good, or an edit fails, its credit is returned automatically. That is a credit, not a refund.", terms: "credits" }],
    },
    {
      id: "dispute",
      q: "Should I dispute the charge with my bank?",
      a: [
        { quote: `If you think a charge is wrong, please contact us at ${EMAIL} before disputing it with your bank or card issuer; we can usually explain or fix a charge quickly.`, terms: "chargebacks" },
        { quote: "If a payment is refunded (for any reason) or disputed through your bank or card issuer (a “chargeback”), what it paid for stops straight away: a subscription payment ends the subscription at once and your account returns to the free plan, and a top-up’s credits are removed from your balance", terms: "chargebacks" },
      ],
    },
  ],
};

const PAGE_ROWS: string[][] = [
  ...(["free", ...PAID_TIERS] as Tier[]).map((t) => [name(t), n(PLANS[t].maxPages), n(maxWordsFor(t))]),
  [`Free trial`, `${n(TRIAL.maxPages)} (longer is turned down)`, n(maxWordsFor(TRIAL.features))],
];

const files: Article = {
  slug: "files",
  label: "Uploads",
  title: "What Unspool can read",
  summary: `File types, the ${MAX_MB} MB limit, page limits by plan, scans and photos.`,
  description: `The files Unspool turns into study reels: PDF, Word, PowerPoint, text, Markdown and photos, up to ${MAX_MB} MB each, with each plan's page and word limits.`,
  intro: "Upload a file, snap a photo of a page, or type a topic. Here's what works, and how much of a long document gets read.",
  questions: [
    {
      id: "types",
      q: "Which files can I upload?",
      a: [
        { list: fileTypeLines() },
        { p: `Each file can be up to ${MAX_MB} MB.` },
        { p: "Older formats (.doc, .ppt) and app files such as Google Docs, Pages or Keynote aren't read directly: save or export them as PDF, Word (.docx) or PowerPoint (.pptx) first." },
        { p: "iPhone photos (HEIC) work when your browser can convert them, as Safari does: Unspool turns them into a JPEG before uploading. If one is turned down, save it as a JPG or take a screenshot of it." },
      ],
    },
    {
      id: "length",
      q: "How long can a document be?",
      a: [
        { table: { head: ["Plan", "Pages or slides read", "Words read"], rows: PAGE_ROWS } },
        { p: "Pages or slides past your plan's limit, and words past its word limit, aren't read; on a computer, the document's details then say “trimmed”. The limit is your plan's when the document is made, and top-up credits add reels, not pages. Prices are on the [pricing page](/pricing)." },
      ],
    },
    {
      id: "scans",
      q: "Can it read scanned PDFs and photos?",
      a: [
        { p: "Yes. For a photo, or a PDF that's a scan (pages with little or no selectable text), AI reads the text from the images. Very large photos are made smaller first." },
        { p: `A scan is read only when the whole file fits: at most ${n(scanPages("free"))} pages on ${name("free")}, ${n(scanPages("plus"))} on ${name("plus")}, ${n(scanPages("pro"))} on ${name("pro")} and ${n(scanPages("ultra"))} on ${name("ultra")}, and at most ${SCAN_MAX_MB} MB. For a longer scan, upload just the pages you need.` },
        { p: "For the best results with photos: one page per photo, in focus, well lit, with the text filling the frame." },
      ],
    },
    {
      id: "topic",
      q: "Can I type a topic or paste my notes instead?",
      a: [
        { p: `Yes. Type a topic or question, like “Photosynthesis, AP Bio”, and Unspool researches it on the web, writes study notes and makes the reels from them. Paste ${n(PASTE_MIN_WORDS)} words or more (a study guide, say) and it's used as it is, without web research, up to ${n(PROMPT_MAX_CHARS)} characters.` },
        { p: "Research notes come from the web and aren't checked by a person, so check anything important against your class materials." },
      ],
    },
    {
      id: "not-allowed",
      q: "Is there anything Unspool won't make reels from?",
      a: [{ p: "Yes: material that breaks the content rules, such as sexual, graphically violent, hateful or dangerous material. Normal study material is fine, even on hard subjects. The rules, and what to do if something is blocked by mistake, are in [Why did my reel fail?](/help/reel-failed#content-rules)" }],
    },
  ],
};

const reelFailed: Article = {
  slug: "reel-failed",
  label: "Troubleshooting",
  title: "Why did my reel fail?",
  summary: "The real reasons an upload or reel fails, and what to do about each one.",
  description: "The real reasons an Unspool upload or reel fails, such as scanned PDFs, unreadable photos, page limits and the content rules, with what to do about each.",
  intro: "When something can't be made, the app shows a short message. Find yours below to see what it means and what to do. A reel that fails for good gives its credit back automatically.",
  questions: [
    {
      id: "photo",
      q: "It says it couldn't read my photo",
      a: [
        { says: "We couldn't read enough in this photo. Try a closer, well-lit shot of the page, with the text in focus.", src: "src/lib/extract.ts" },
        { p: "The photo was too blurry, dark or far away, or has very little text. Retake it closer, in good light, with one page filling the frame and the text in focus." },
        { says: "We couldn't use this photo. Try a smaller or clearer one.", src: "src/lib/extract.ts" },
        { p: "The photo couldn't be processed. Save it as a JPG, or take a screenshot of it, and upload that." },
      ],
    },
    {
      id: "scan",
      q: "My scanned PDF was turned down",
      a: [
        { says: ["This PDF looks scanned (photos of pages), and scans can be up to ", " pages on your plan. Try a PDF of just the pages you need."], src: "src/lib/extract.ts" },
        { p: `A scan is read as images, so the whole file must fit: up to ${n(scanPages("free"))} pages on ${name("free")}, ${n(scanPages("plus"))} on ${name("plus")}, ${n(scanPages("pro"))} on ${name("pro")} and ${n(scanPages("ultra"))} on ${name("ultra")}. Upload just the pages you need (most phones and computers can save a range of pages as a new PDF), or a PDF with real, selectable text, which follows your plan's normal page limit.` },
        { says: "This PDF looks scanned and is too large to read. Try a smaller file.", src: "src/lib/extract.ts" },
        { p: `The scan is over ${SCAN_MAX_MB} MB. Split it into parts, or save it at a lower quality.` },
      ],
    },
    {
      id: "no-text",
      q: "It says there isn't enough readable text",
      a: [
        { says: "We couldn't find enough readable text in this file.", src: "src/lib/extract.ts" },
        { p: "Unspool found almost no text it could read: for example, slides that are only pictures, or a mostly blank file. Check it's the right file. If the text is inside pictures, export the slides or pages as a PDF (a PDF with no text layer is read as a scan), upload a photo of the page, or type the topic instead." },
      ],
    },
    {
      id: "cant-open",
      q: "It says my file doesn't look right or couldn't be opened",
      a: [
        { says: ["This file doesn't look like a real .", " file. Try exporting it again."], src: "src/lib/extract.ts" },
        { p: "The file's contents don't match its name, usually because it was renamed (a .doc renamed to .docx, say) or is locked with a password. Open it in the app that made it, remove any password, and save or export it again as that type. A PDF that needs a password to open can't be read either: save a copy without the password." },
        { says: "We couldn't open this file. Try exporting it again.", src: "src/lib/extract.ts" },
        { p: "The file is damaged. Save or export a fresh copy and upload that." },
        { says: "This file is too large to unpack. Try a smaller file.", src: "src/lib/extract.ts" },
        { p: "The Word or PowerPoint file holds too much, often large pictures or videos. Save a copy without them, or export it as a PDF." },
        { says: "This PDF took too long to read. Try exporting it again, or a smaller file.", src: "src/lib/extract.ts" },
        { p: "Export the PDF again, or upload a smaller part of it." },
      ],
    },
    {
      id: "turned-down",
      q: "My file was turned down as soon as I picked it",
      a: [
        { says: "That file type isn't supported yet. Try PDF, DOCX, PPTX, TXT, MD or a photo of your notes.", src: "src/components/upload/upload-store.ts" },
        { p: "See [What Unspool can read](/help/files) for the file types and how to convert others." },
        { says: `That file is over ${MAX_MB} MB. Try a smaller one (or the chapter you need).`, src: "src/components/upload/upload-store.ts" },
        { p: "Upload the part you need, or export it at a smaller size." },
        { says: "That file is empty.", src: "src/components/upload/upload-store.ts" },
        { p: "The file has nothing in it. Save it again and upload the new copy." },
      ],
    },
    {
      id: "content-rules",
      q: "It says my upload goes against the content rules",
      a: [
        { says: "This can't be made into reels: it goes against Unspool's content rules. Upload study material instead.", src: "src/lib/moderation.ts" },
        { p: "An automated check screens what you upload, type or paste before reels are made. Normal study material is allowed, even on hard subjects such as wars, sex education, drug policy or mental health. What's blocked is material that's mainly:" },
        {
          list: [
            "sexual content involving anyone under 18, or sexually explicit material;",
            "graphic gore or violence for its own sake, or praise of real attacks;",
            "instructions that help someone make weapons, explosives or poisons, make or buy illegal drugs, hack or steal, or hurt themselves or others;",
            "encouragement of suicide, self-harm or eating disorders;",
            "hate speech, slurs, harassment or extremist propaganda;",
            "an attack on, threat to, or private information about a real private person.",
          ],
        },
        { p: `Most blocks count as a strike (not when the check gave no answer, or when web research notes caused the block), and ${STRIKE_LIMIT} strikes within ${STRIKE_DAYS} days pause uploads.` },
        { says: "Uploads are paused on this account because recent uploads broke Unspool's content rules.", src: "src/app/api/uploads/route.ts" },
        { p: `Uploads start again as older strikes pass ${STRIKE_DAYS} days, and you can still watch the reels you have. Think it was a mistake? Email ${MAIL} from the address on your account with the document's name and when you uploaded it, and a person will look at it. If we agree it was a mistake, we remove the strike. The full rules are in the [Terms](/terms#content-rules).` },
      ],
    },
    {
      id: "topic",
      q: "It says my topic isn't specific enough",
      a: [
        { says: "That's not specific enough to study. Try naming the topic, class or chapter, like “Photosynthesis, AP Bio”.", src: "src/lib/pipeline.ts" },
        { p: "Name the subject and what you're studying, such as a chapter title and your class. Very short or unclear topics can't be researched well." },
      ],
    },
    {
      id: "trial-limits",
      q: "My document was turned down during the free trial",
      a: [
        { says: TRIAL_PAGES_MESSAGE, src: "src/lib/plans.ts" },
        { p: `During the free trial, documents can be up to ${TRIAL.maxPages} pages. Upload a shorter part, such as one chapter.` },
        { says: ["Free trial mode doesn't support more than ", " uploads a day. Try again tomorrow, or keep going with Pro."], src: "src/app/api/uploads/route.ts" },
        { p: `The trial allows up to ${LIMITS.trialUploadsPerDay} uploads a day. Try again the next day.` },
      ],
    },
    {
      id: "retry",
      q: "It says something went wrong, or to tap retry",
      a: [
        { says: "Unspool was too busy right then. Tap retry in a minute.", src: "src/lib/pipeline.ts" },
        { says: "Our reel writer hit a hiccup. Tap retry.", src: "src/lib/pipeline.ts" },
        { says: "This one took too long to make. Tap retry, or try a shorter document.", src: "src/lib/pipeline.ts" },
        { says: "Something went wrong while unspooling. Tap retry.", src: "src/lib/pipeline.ts" },
        { p: `These are usually hiccups on our side: tap retry. A document can be retried up to ${LIMITS.retriesPerDocumentPerDay} times a day, and each reel gets up to ${LIMITS.maxReelAttempts} attempts. A reel that fails for good gives its credit back automatically (a credit, not a refund).` },
        { p: "If the same PDF fails this way every time, the file itself may be the problem: a PDF that needs a password to open, or a damaged one, can fail with these messages too. Save a copy without the password, or export the PDF again, and upload that." },
        { says: "Too many retries for this document today. Try again tomorrow.", src: "src/app/api/documents/[id]/retry/route.ts" },
        { says: "This file can't be made into reels. Try uploading a different file.", src: "src/app/api/documents/[id]/retry/route.ts" },
        { p: "This one means retrying can't help, because the file couldn't be read or broke the content rules. Fix the file as described above and upload it again." },
      ],
    },
    {
      id: "waiting",
      q: "My next reel is waiting. Did it fail?",
      a: [{ p: `No. On the free plan, the first reel is free, then the next free reel unlocks every ${FREE_REEL_INTERVAL_MIN} minutes, up to ${FREE_REELS_PER_DAY} a day. Paid plans and top-ups use credits instead: see the [pricing page](/pricing).` }],
    },
  ],
};

const privacy: Article = {
  slug: "privacy",
  label: "Privacy",
  title: "Your privacy in one page",
  summary: "What we store, who can see it, what goes to AI providers and when it's deleted.",
  description: "What Unspool stores, who can see it, what goes to AI providers, and when it's deleted, in one page. The full Privacy Policy has every detail.",
  intro: "A one-page summary of our [Privacy Policy](/privacy). The policy has the full detail, and it's what applies.",
  questions: [
    {
      id: "who-sees",
      q: "Who can see my documents and reels?",
      a: [
        { p: "Other users can't. Documents you upload, topics you type and text you paste are private to your account, and we never publish them. A reel becomes visible to others only if:" },
        {
          list: [
            "you create a share link for it: anyone with the link can watch that one reel, and you can turn the link off at any time;",
            "you run a Team and add the document to its training.",
          ],
        },
        { p: "If you join a Team, its Managers see your name, a masked email, your role and your progress on that Team's training, and nothing else in your account." },
        { p: "The person who runs Unspool can see account and document lists, and open a document's reels, in a protected admin panel. That's used only to run, support and protect the service, check content against our rules, look into abuse or a report, answer your requests or comply with the law, never to browse documents: see the [Privacy Policy](/privacy#operator-access)." },
      ],
    },
    {
      id: "ai",
      q: "Do you use my files to train AI, or sell my data?",
      a: [
        { p: "No. We don't use your documents to train AI models, and we don't sell or share your personal information for advertising. Our pages have no advertising trackers, tracking pixels or third-party analytics." },
        { p: "To make reels, parts of your content go to AI providers that work for us, and each gets only what it needs:" },
        {
          list: [
            "Anthropic: the document's text and file name (for a scan or photo, the pages themselves), to check it against the content rules, read scans and photos, research typed topics and write the scripts;",
            "a text-to-speech provider (such as ElevenLabs or OpenAI): only the spoken lines, to make the voiceover;",
            "fal.ai or Replicate: only short scene descriptions, to make the illustrations.",
          ],
        },
        { p: "Payments go through Stripe: we never see or store your card number." },
      ],
    },
    {
      id: "stored",
      q: "What does Unspool keep about me?",
      a: [
        { p: "In short, we keep:" },
        {
          list: [
            "your account: email, sign-in details, profile and plan;",
            "your documents and what's made from them: the file, its text, the reels, voiceovers, images and videos;",
            "a log of the pages you visit and what you do on them, with your IP address and country;",
            "billing records (your plan, its status, purchases), while Stripe holds the payment details;",
            "records that enforce limits, such as your uploads, with a scrambled (hashed) version of your network address.",
          ],
        },
      ],
    },
    {
      id: "deleted",
      q: "When is it deleted?",
      a: [
        {
          table: {
            head: ["What", "When it's deleted"],
            rows: [
              ["Documents and reels", "When you delete the document or your account"],
              ["Your account, profile and plan", "When you delete your account"],
              ["Previews made while signed out, never added to an account", `After ${LIMITS.anonymousRetentionDays} days`],
              ["Visit log", `After ${VISIT_LOG_DAYS} days. Your email, account ID and IP address are removed from it when you delete your account`],
              ["Content-rule strikes", `After ${STRIKE_DAYS + 1} days`],
              ["Payment records", "Stripe keeps them for as long as the law requires"],
              ["The free-trial card check", "Your card's fingerprint is kept, unlinked from you, so one card can't start a second free trial"],
            ],
          },
        },
        { p: "Every item, including backups, is in the [Privacy Policy](/privacy#retention)." },
      ],
    },
    {
      id: "delete",
      q: "How do I delete a document or my account?",
      a: [
        { p: "A document: in your Studio, tap **Edit** above your spools and delete it, or choose **Delete this document** from its menu. Its file, text, reels, audio, videos and share links go with it. Credits spent on it aren't returned." },
        { p: "Your whole account:" },
        {
          steps: [
            "If you have a plan or a trial, cancel it first ([How to cancel](/help/cancel)): the app won't delete an account that can still be charged.",
            "Open **Manage account**, choose **Delete account**, type DELETE and confirm.",
            "If it asks, log out and back in first: deleting needs a sign-in from the last day.",
          ],
        },
        { p: `Can't sign in? Email ${MAIL} from the address on your account, and we'll verify the request and delete the account for you.` },
      ],
    },
    {
      id: "rights",
      q: "What are my privacy rights?",
      a: [{ p: `Wherever you live, you can ask to access, correct, delete or export your information, and object to some uses: email ${MAIL}. California residents can also read our [Do Not Sell or Share notice](/privacy#do-not-sell).` }],
    },
  ],
};

const parents: Article = {
  slug: "parents",
  label: "Parents",
  title: "For parents",
  summary: "What Unspool is, age and safety, and how a parent can pay today.",
  description: "For parents and guardians: what Unspool is, who it's for, how students' files are kept private, and how you can pay for a plan today.",
  intro: "Unspool is a study app. A student uploads their own notes, a textbook chapter, slides or a photo of a page, and AI turns it into short videos with a voiceover, captions and a quiz. Here's what parents usually ask.",
  questions: [
    {
      id: "what",
      q: "What is Unspool?",
      a: [
        { p: "Unspool turns study material into short vertical videos (reels), one per key idea, each with a voiceover, captions, visuals and usually a quiz at the end. Students can also type a topic, which Unspool researches on the web." },
        { p: "It's a study aid. Reels are written by AI and can contain mistakes, so anything important should be checked against the original." },
      ],
    },
    {
      id: "age",
      q: "How old do you have to be?",
      a: [
        { p: "13 or older, or older where local law sets a higher age (up to 16 in some European countries, unless a parent consents where the law allows). Anyone under 18 needs a parent's or guardian's permission to use Unspool, and only a parent or guardian may buy a plan for them." },
        { p: `Unspool isn't for children under 13. If you think your child under 13 has an account, email ${MAIL} and we'll close it and delete its information.` },
      ],
    },
    {
      id: "safety",
      q: "Is it safe? Who can see what my child uploads?",
      a: [
        {
          list: [
            "Uploads and reels are private to your child's account: no other user sees them unless your child creates a share link for a reel (anyone with the link can watch it, and it can be turned off at any time). If your child joins a Team, its Managers see their name, a masked email, their role and their progress on that Team's training, and nothing else.",
            "The person who runs Unspool can see an account's document list and open its reels in a protected admin panel, only to run, support and protect the service, as the [Privacy Policy](/privacy#operator-access) explains.",
            `Everything uploaded, typed or pasted is checked by an automated content check first. Sexual, graphically violent, hateful and dangerous material is blocked, and ${STRIKE_LIMIT} blocks within ${STRIKE_DAYS} days pause uploads.`,
            "We don't sell or share personal information for advertising, our pages have no advertising trackers, and files are never used to train AI.",
            "Push notifications are optional. We don't send text messages or make marketing calls: anyone who texts or calls claiming to be Unspool and asking for a code, password or payment isn't us.",
          ],
        },
        { p: "More in [Your privacy in one page](/help/privacy)." },
      ],
    },
    {
      id: "cost",
      q: "How much does it cost?",
      a: [
        { p: `There's a free plan with no card: the first reel is free, then 1 more every ${FREE_REEL_INTERVAL_MIN} minutes, up to ${FREE_REELS_PER_DAY} a day. Paid plans (${PAID_NAMES}) bill weekly or yearly and add more reels and longer documents. Prices are on the [pricing page](/pricing).` },
        { p: `There's also a ${TRIAL_LENGTH_ADJ} free trial. It needs a card and becomes a paid weekly ${TRIAL_BECOMES} plan unless it's canceled before it ends: see [How the free trial works](/help/free-trial).` },
        { p: "If you'd rather not have a subscription, top-ups are one-time packs of reel credits that never expire, and they work on a free account too." },
      ],
    },
    {
      id: "pay",
      q: "How can I pay for my child's plan?",
      a: [
        { p: "Payments are made inside your child's Unspool account, on Stripe's secure checkout page:" },
        {
          steps: [
            "Sign in to your child's account with them.",
            "Choose a plan, the free trial or a top-up on the [pricing page](/pricing).",
            "Enter your own card, or another way to pay that checkout offers, on Stripe's page. Unspool never sees the card number.",
          ],
        },
        { p: "The plan belongs to your child's account. Stripe's receipts, and our trial emails (the confirmation and the reminder before the first charge), go to the email address on that account. In the billing page (**Manage or cancel subscription** in **Manage account**) you can change the billing email so Stripe's receipts come to you; our trial emails still go to the account's address." },
        { p: "To cancel later, use the same billing page: see [How to cancel](/help/cancel). All payments are final, as our [refund policy](/help/refunds) explains." },
      ],
    },
    {
      id: "contact",
      q: "Who runs Unspool, and how do I reach you?",
      a: [{ p: `Unspool is a business operated from Massachusetts, United States. Email ${MAIL} with any question, including a parent's or guardian's question about a child's account.` }],
    },
  ],
};

const contact: Article = {
  slug: "contact",
  label: "Contact",
  title: "Contact us",
  summary: `One address for everything: ${EMAIL}.`,
  description: "How to reach Unspool: one email address for help, billing, privacy requests and security reports, and what to include so we can help quickly.",
  intro: `One address for everything: ${MAIL}. Help, billing, privacy requests, a blocked upload and security reports all go there.`,
  questions: [
    {
      id: "how",
      q: "How do I contact Unspool?",
      a: [{ p: `Email ${MAIL}. Write from the email address on your Unspool account if you can, so we can find your account.` }],
    },
    {
      id: "include",
      q: "What should I include?",
      a: [
        {
          list: [
            "About a charge: the date of the charge. Tell us about a suspected billing error within 60 days of it.",
            "About a blocked upload: the document's name and when you uploaded it.",
            "About a failed document: its name and the message the app showed.",
            "A privacy request: what you'd like (a copy of your information, a correction or a deletion).",
          ],
        },
      ],
    },
    {
      id: "account-by-email",
      q: "Can you cancel or delete my account for me?",
      a: [{ p: "Yes, if you email from the address on your account. Canceling yourself is fastest: see [How to cancel](/help/cancel). If you can't sign in, we'll verify the request and delete the account for you." }],
    },
    {
      id: "texts",
      q: "Will Unspool ever text or call me?",
      a: [{ p: "No. We don't send text messages to users and don't make marketing calls. Anyone who texts or calls you claiming to be Unspool and asking for a code, password or payment is not us." }],
    },
  ],
};

/** In the order the front page shows them. */
export const HELP_ARTICLES: Article[] = [freeTrial, cancel, refunds, files, reelFailed, privacy, parents, contact];

export const helpArticle = (slug: string) => HELP_ARTICLES.find((a) => a.slug === slug);

// ---------------------------------------------------------------------------
// Plain text, for structured data
// ---------------------------------------------------------------------------

/** Text without the inline markup: links keep their label, bold its words. */
export const plain = (text: string) => text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1");

/** A quoted app message: parts the app fills in with a value are joined with "…". */
export const said = (s: string | string[]) => (Array.isArray(s) ? s.join("…") : s);

export function blockText(b: Block): string {
  if ("p" in b) return plain(b.p);
  if ("steps" in b) return b.steps.map((s, i) => `${i + 1}. ${plain(s)}`).join(" ");
  if ("list" in b) return b.list.map((s, i, all) => { const t = plain(s); return /[.;:!?]$/.test(t) ? t : `${t}${i === all.length - 1 ? "." : ";"}`; }).join(" ");
  if ("quote" in b) return `“${b.quote}” (Unspool Terms of Service: ${TERMS_SECTIONS[b.terms]})`;
  if ("says" in b) return `The app says: “${said(b.says)}”`;
  const { head, rows } = b.table;
  return rows.map((r) => (head.length === 2 ? `${r[0]}: ${r[1]}.` : `${r[0]}: ${r.slice(1).map((c, i) => `${head[i + 1].toLowerCase()} ${c}`).join(", ")}.`)).join(" ");
}

export const answerText = (q: Question) => q.a.map(blockText).join(" ");

/** The page's questions and answers as FAQPage structured data. */
export function faqJsonLd(a: Article) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: a.questions.map((q) => ({ "@type": "Question", name: q.q, acceptedAnswer: { "@type": "Answer", text: answerText(q) } })),
  };
}
