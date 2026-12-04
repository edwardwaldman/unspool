import "server-only";
import { siteUrl } from "./config";
import { emailConfigured, letter, sendEmail, type Mail } from "./email";
import { FREE_REEL_INTERVAL_MIN, FREE_REELS_PER_DAY } from "./plans";
import { adminClient } from "./supabase/admin";

// "Welcome to Unspool": one email to each new account, right after it signs up (the sign-up window's sign-in step and
// the Google / email-link callback both call sendWelcome). What Unspool does, how to make the first reel, and what the
// free plan includes, with a button straight to the Studio.

const WINDOW_MS = 24 * 3600 * 1000;

/** The email itself (no address): also what the owner's previews show. */
export function welcomeLetter(): Omit<Mail, "to"> {
  return letter({
    subject: "Welcome to Unspool",
    preview: "Turn your notes, slides and textbook pages into short reels you can scroll and study.",
    hero: "welcome",
    heroAlt: "A document turned into reels",
    headline: "Welcome to Unspool",
    body: [
      "You're in. Unspool turns your notes, slides, PDFs and textbook pages into short reels you can scroll like a feed, each with a voiceover, captions and a quick quiz at the end.",
      "Making your first one takes a minute:",
    ],
    list: [
      "Upload a document: a PDF, Word file, PowerPoint or a photo of a page. Or just type a topic.",
      "We read it, plan the reels and write and voice each one. The first is ready in a few minutes.",
      "Watch, then answer the quiz at the end of each reel to see what stuck.",
    ],
    button: { label: "Make your first reel", url: `${siteUrl()}/studio` },
    after: [
      `On the free plan the first reel of every document is free, and another unlocks every ${FREE_REEL_INTERVAL_MIN} minutes, up to ${FREE_REELS_PER_DAY} a day. Plus, Pro and Ultra make every reel at once.`,
      "Questions or ideas? Just reply to this email.",
    ],
    footer: "You're getting this because you just made an Unspool account. Account emails only, never marketing.",
  });
}

/**
 * Send the welcome email to this account if it was made in the last day and hasn't had it. Safe to call on every
 * sign-in: the claim is one conditional update, so it goes once even if two requests race.
 */
export async function sendWelcome(userId: string) {
  if (!emailConfigured()) return;
  const db = adminClient();
  const { data } = await db
    .from("profiles")
    .update({ welcome_sent_at: new Date().toISOString() })
    .eq("id", userId)
    .is("welcome_sent_at", null)
    .gt("created_at", new Date(Date.now() - WINDOW_MS).toISOString())
    .select("email");
  const claimed = (data ?? []) as { email: string | null }[];
  if (!claimed.length) return;
  // The address on the account now (the profile keeps the one it signed up with).
  const { data: u } = await db.auth.admin.getUserById(userId);
  const to = u?.user?.email ?? claimed[0].email;
  const err = to ? await sendEmail({ to, ...welcomeLetter() }).catch((e: unknown) => String(e)) : "no address";
  if (err) {
    console.error("[welcome-email] send failed", userId, err);
    await db.from("profiles").update({ welcome_sent_at: null }).eq("id", userId);
  }
}
