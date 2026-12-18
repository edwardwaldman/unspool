import "server-only";
import { siteUrl } from "./config";
import { emailConfigured, letter, sendEmail, type Mail } from "./email";
import { FREE_REEL_INTERVAL_MIN, FREE_REELS_PER_DAY } from "./plans";
import { adminClient } from "./supabase/admin";

// "Welcome to Unspool": one email to each new account, right after it signs up (the sign-up window's sign-in step and
// the Google / email-link callback both call sendWelcome). What Unspool does, how to make the first reel, and what the
// free plan includes, with a button straight to the Studio.
//
// A failed send is put back to "not sent", and sendMissedWelcomes() (for a daily job) tries those again: until 11 Dec
// Resend refused every send (the app's key was from an account where the domain wasn't verified) and the people who
// signed up then never got one, because only a later sign-in could retry. The window is a week, so a late retry, or an
// email sign-up confirmed days after the form (its profile dates from the form), still gets it.

const WINDOW_MS = 7 * 24 * 3600 * 1000;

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
      `On the free plan the first reel of every document is free, and another unlocks every ${FREE_REEL_INTERVAL_MIN} minutes, up to ${FREE_REELS_PER_DAY} a day. Plus, Pro and Ultra skip the wait.`,
      "Questions or ideas? Just reply to this email.",
    ],
    footer: "You're getting this because you just made an Unspool account. Account emails only, never marketing.",
  });
}

/**
 * Send the welcome email to this account if it was made in the last week, has a confirmed address and hasn't had it.
 * Safe to call on every sign-in: the claim is one conditional update, so it goes once even if two requests race.
 * Returns whether it was sent.
 */
export async function sendWelcome(userId: string): Promise<boolean> {
  if (!emailConfigured()) return false;
  const db = adminClient();
  const { data } = await db
    .from("profiles")
    .update({ welcome_sent_at: new Date().toISOString() })
    .eq("id", userId)
    .is("welcome_sent_at", null)
    .gt("created_at", new Date(Date.now() - WINDOW_MS).toISOString())
    .select("email");
  const claimed = (data ?? []) as { email: string | null }[];
  if (!claimed.length) return false;
  // The address on the account now (the profile keeps the one it signed up with), and only once it's confirmed: the
  // sign-in paths only get here after that, but the retry pass also sees sign-ups that never entered their code.
  const { data: u } = await db.auth.admin.getUserById(userId);
  const release = () => db.from("profiles").update({ welcome_sent_at: null }).eq("id", userId);
  if (!u?.user?.email_confirmed_at) {
    await release();
    return false;
  }
  const to = u.user.email ?? claimed[0].email;
  const err = to ? await sendEmail({ to, ...welcomeLetter() }).catch((e: unknown) => String(e)) : "no address";
  if (err) {
    console.error("[welcome-email] send failed", userId, err);
    await release();
    return false;
  }
  return true;
}

/**
 * Retry the welcome for recent accounts that don't have it yet (a send that failed, or a sign-up confirmed after its
 * sign-in step). For a daily job; each account goes through sendWelcome's own claim, so it can't double-send with a
 * sign-in happening at the same moment. Returns how many were sent.
 */
export async function sendMissedWelcomes(limit = 100): Promise<number> {
  if (!emailConfigured()) return 0;
  const { data } = await adminClient()
    .from("profiles")
    .select("id")
    .is("welcome_sent_at", null)
    .gt("created_at", new Date(Date.now() - WINDOW_MS).toISOString())
    .order("created_at", { ascending: false })
    .limit(limit);
  let sent = 0;
  for (const { id } of (data ?? []) as { id: string }[]) if (await sendWelcome(id).catch(() => false)) sent++;
  return sent;
}
