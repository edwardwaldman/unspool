import "server-only";
import { siteUrl } from "./config";
import { emailConfigured, letter, sendEmail, type Mail } from "./email";
import { sendPush } from "./push";
import { adminClient } from "./supabase/admin";
import { unsubscribeUrl } from "./unsubscribe";

// "Your reels are ready" email and push, sent once per document when its first reel finishes.
// Why: people upload, wait for the first reel, close the tab and never come back (several early accounts made
// 9-15 reels and watched none). Signed-in documents only (anonymous uploads have no address); never test mode.
// It carries the same one-click unsubscribe link as the other optional emails, and isn't sent to an address that used
// one: its footer used to ask people to reply "stop", and nothing reads those replies automatically.

/** The email itself (no address): also what the previews show (scripts/email-previews.mts). */
export function readyLetter(documentId: string, title: string | null, unsubscribe?: string): Omit<Mail, "to"> {
  const name = title?.trim() ? `“${title.trim().slice(0, 120)}”` : "your upload";
  return letter({
    subject: "Your reels are ready 🎬",
    hero: "ready",
    heroAlt: "Your reels are ready",
    headline: "Your first reel is ready",
    body: [`Your first reel of ${name} is ready to watch.`],
    button: { label: "Watch it now", url: `${siteUrl()}/s/${documentId}` },
    after: ["Watch it, then try the quiz at the end to see what stuck."],
    footer: "You're getting this because you made reels on Unspool.",
    unsubscribe,
  });
}

export async function notifyFirstReelReady(documentId: string) {
  const db = adminClient();
  const { data: doc } = await db.from("documents").select("id,user_id,title,test_mode").eq("id", documentId).maybeSingle<{ id: string; user_id: string | null; title: string | null; test_mode: boolean | null }>();
  if (!doc?.user_id || doc.test_mode) return;
  // A push to every device that turned notifications on (works even when email isn't set up).
  const title = doc.title?.trim();
  await sendPush(doc.user_id, { title: "Your reels are ready 🎬", body: title ? `Your first reel of “${title}” is ready to watch.` : "Your first reel is ready to watch.", url: `/s/${doc.id}`, tag: `ready-${doc.id}` });
  if (!emailConfigured()) return;
  const { data: u } = await db.auth.admin.getUserById(doc.user_id);
  const to = u?.user?.email;
  if (!to) return;
  const { data: unsub } = await db.from("email_unsubscribes").select("email").eq("email", to.toLowerCase().trim()).maybeSingle();
  if (unsub) return;
  const err = await sendEmail({ to, ...readyLetter(doc.id, doc.title, unsubscribeUrl(to)) });
  if (err) console.error("[ready-email] send failed", documentId, err);
}
