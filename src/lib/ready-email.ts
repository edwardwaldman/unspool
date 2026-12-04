import "server-only";
import { siteUrl } from "./config";
import { emailConfigured, letter, sendEmail } from "./email";
import { sendPush } from "./push";
import { adminClient } from "./supabase/admin";

// "Your reels are ready" email and push, sent once per document when its first reel finishes.
// Why: people upload, wait for the first reel, close the tab and never come back (several early accounts made
// 9-15 reels and watched none). Signed-in documents only (anonymous uploads have no address); never test mode.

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
  const url = `${siteUrl()}/s/${doc.id}`;
  const name = doc.title?.trim() ? `“${doc.title.trim().slice(0, 120)}”` : "your upload";
  const mail = letter({
    subject: "Your reels are ready 🎬",
    hero: "ready",
    heroAlt: "Your reels are ready",
    headline: "Your first reel is ready",
    body: [`Your first reel of ${name} is ready to watch.`],
    button: { label: "Watch it now", url },
    after: ["Watch it, then try the quiz at the end to see what stuck."],
    footer: "You're getting this because you made reels on Unspool. Reply \"stop\" and we won't email you again.",
  });
  const err = await sendEmail({ to, ...mail });
  if (err) console.error("[ready-email] send failed", documentId, err);
}
