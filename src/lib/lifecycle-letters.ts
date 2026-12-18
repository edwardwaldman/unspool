import { letter, type Mail } from "./email-layout";

// The lifecycle emails themselves (who gets them and when: lib/lifecycle-rules.ts; sending: lib/lifecycle.ts). Kept
// apart, with every link passed in, so the previews and scripts/lifecycle-test.mts can build them without the server.
// Each states only what the database says about the document: its title and how many reels it has. Never a made-up
// streak, score or "you're 80% there".

/** A document's title for a sentence: curly quotes, one line, at most 120 characters. Null when it has none. */
const quoted = (title: string | null | undefined, max = 120) => {
  const t = (title ?? "").replace(/\s+/g, " ").trim();
  return t ? `“${t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t}”` : null;
};
const reels = (n: number) => `${n} reel${n === 1 ? "" : "s"}`;
/** A link with the email named in utm_source, the one campaign tag the visit log keeps. */
const tagged = (url: string, source: string) => `${url}${url.includes("?") ? "&" : "?"}utm_source=${source}`;

export type WaitingInput = {
  title: string | null;
  reelCount: number;
  readyReels: number;
  /** The document's page (…/s/<id>). */
  url: string;
  /** This recipient's one-click unsubscribe link (footer link and List-Unsubscribe header). */
  unsubscribe?: string;
};

/** "Your reels are waiting": a document made a day or two ago, with most of its reels not yet watched. */
export function reelsWaitingLetter(p: WaitingInput): Omit<Mail, "to"> {
  const name = quoted(p.title);
  const short = quoted(p.title, 48);
  const ready =
    p.readyReels >= p.reelCount ? (p.reelCount === 1 ? "It's ready to watch." : "They're all ready to watch.") : p.readyReels === 1 ? "The first one is ready to watch now." : `${p.readyReels} of them are ready to watch now.`;
  return letter({
    subject: short ? `Your reels of ${short} are waiting` : "Your reels are waiting",
    preview: `${name ?? "Your document"}: ${reels(p.reelCount)}. ${ready}`,
    // The "Your reels are ready" banner: true here (one is ready at least), and it shows no numbers. The plain brand
    // banner has a made-up "73%" quiz score in it, which would read as this student's progress.
    hero: "ready",
    heroAlt: "Your reels are ready to watch",
    headline: "Your reels are waiting",
    body: [`You turned ${name ?? "a document"} into ${reels(p.reelCount)} on Unspool. ${ready}`, "Each one is short, with a voiceover and a quick quiz at the end to see what stuck."],
    button: { label: "Watch your reels", url: tagged(p.url, "lifecycle_reels_waiting") },
    footer: "You're getting this because you made reels on Unspool. We send this once per document.",
    unsubscribe: p.unsubscribe,
  });
}

export type PickUpInput = {
  title: string | null;
  reelCount: number;
  /** The latest document's page (…/s/<id>). */
  url: string;
  /** The Studio, for something new. */
  studioUrl: string;
  unsubscribe?: string;
};

/** "Pick up where you left off": no visit for a few days. Links straight to their latest document. */
export function pickUpLetter(p: PickUpInput): Omit<Mail, "to"> {
  const name = quoted(p.title);
  return letter({
    subject: "Pick up where you left off",
    preview: name ? `Your ${reels(p.reelCount)} of ${name} are right where you left them.` : "Your reels are right where you left them.",
    hero: "ready",
    heroAlt: "Your reels are ready to watch",
    headline: "Pick up where you left off",
    body: [
      name ? `It's been a few days. Your ${reels(p.reelCount)} of ${name} are right where you left them.` : `It's been a few days. Your ${reels(p.reelCount)} are right where you left them.`,
      "A few minutes is enough for a reel or two, and the quiz at the end of each shows what stuck.",
    ],
    button: { label: "Back to your reels", url: tagged(p.url, "lifecycle_pick_up") },
    after: [`Something new to study? Upload it or type a topic at ${p.studioUrl} and get fresh reels.`],
    footer: "You're getting this because you have an Unspool account and haven't been back for a few days. We send this at most twice until you visit again.",
    unsubscribe: p.unsubscribe,
  });
}

export type ExamSeason = "mocks" | "ap";

/**
 * Exam-season nudge (January mocks, AP exams in May). A template only: nothing selects anyone for it or sends it on a
 * schedule. The owner decides if and when it goes out.
 */
export function examSeasonLetter(season: ExamSeason, p: { studioUrl: string; unsubscribe?: string }): Omit<Mail, "to"> {
  const url = tagged(p.studioUrl, `lifecycle_exam_${season}`);
  const ap = season === "ap";
  return letter({
    subject: ap ? "AP exams are in May" : "Mocks coming up?",
    preview: ap ? "Turn your review notes into short reels with a quiz at the end of each." : "Turn your revision notes into short reels with a quiz at the end of each.",
    // No banner: the brand one shows a "73%" quiz score, which could read as a promise about their exam.
    headline: ap ? "AP exams are in May" : "Mocks coming up?",
    body: ap
      ? ["Got a unit you still need to nail? Upload your notes, a review sheet or a textbook chapter, or just type the topic, and Unspool turns it into short reels you can watch anywhere.", "Each reel ends with a quick quiz, so you find out what you know before exam day does."]
      : ["January mocks are close. Upload your revision notes, a past paper or a textbook chapter, or just type the topic, and Unspool turns it into short reels you can watch on the way to school.", "Each reel ends with a quick quiz, so you find out what you know before the exam does."],
    button: { label: ap ? "Make reels for your AP exam" : "Make reels from your notes", url },
    footer: ap
      ? "You're getting this because you have an Unspool account. AP is a trademark registered by the College Board, which is not affiliated with, and does not endorse, Unspool."
      : "You're getting this because you have an Unspool account.",
    unsubscribe: p.unsubscribe,
  });
}
