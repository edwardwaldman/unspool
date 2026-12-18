import { sendAlertText, textAlertsConfigured } from "@/lib/alert-text";
import { emailConfigured, letter, sendEmail, validEmail } from "@/lib/email";
import { error, json } from "@/lib/http";
import { ownerEmails } from "@/lib/owner";
import { claimRate } from "@/lib/rate";
import { inertLinks } from "@/lib/schema";
import { clientIpHash } from "@/lib/viewer";

export const dynamic = "force-dynamic";

// Enterprise "Request a demo" (the /teams page): emails the request to the owner and sends a phone alert carrying the
// contact details, so a lead is never lost even if one channel fails. No account needed. unspool.cc has no inbox of its
// own, so it goes to DEMO_REQUEST_TO if set, else the owner account's email(s). A hidden "website" field catches bots,
// and each network is limited to a few requests an hour, with a daily cap for everyone (each request can send a paid SMS).
const TEAM_SIZES = ["1-25", "26-100", "101-500", "500+"] as const;
/** Text as typed, minus control characters (line breaks typed into a field reached the email's Subject header). */
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u2028\u2029]/g, " ").trim().slice(0, n) : "");
/** One line: for the subject and the phone alert. */
const line = (s: string, n: number) => s.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (clip(body.website, 200)) return json({ ok: true }); // honeypot: pretend it worked
  // What's typed goes into an email to the owner: web addresses in it are kept as text, never made links.
  const name = inertLinks(clip(body.name, 120)), email = clip(body.email, 254).toLowerCase(), company = inertLinks(clip(body.company, 160));
  const teamSize = TEAM_SIZES.includes(body.teamSize as (typeof TEAM_SIZES)[number]) ? (body.teamSize as string) : "";
  const notes = inertLinks(clip(body.notes, 2000));
  if (!name || !company || !teamSize) return error(400, "Please fill in your name, company and team size.");
  if (!validEmail(email)) return error(400, "Please enter a valid work email.");

  // Shared across every server instance (the old in-memory list only saw one): 3 an hour per network, 30 a day in all.
  const net = await clientIpHash();
  const mine = await claimRate(`demo:${net}`, 3, 3600);
  const all = mine ? await claimRate("demo:all", 30, 86400) : mine;
  if (!mine || !all) return error(429, "Too many requests. Please try again in an hour, or email us.");

  const to = (process.env.DEMO_REQUEST_TO?.trim() ? [process.env.DEMO_REQUEST_TO.trim()] : ownerEmails()).filter(validEmail);
  const mail = letter({
    subject: `Demo request: ${line(company, 80)} (${teamSize})`,
    hero: "lead",
    heroAlt: "New demo request",
    headline: `${line(company, 80)} wants a demo`,
    body: ["A new enterprise demo request came in from the Teams page."],
    list: [`Name: ${name}`, `Work email: ${email}`, `Company: ${company}`, `Team size: ${teamSize}`],
    after: [`What they'd turn into reels:\n${notes || "(not given)"}`, `Reply to ${email} to book the demo.`],
    // Only a plain address goes into a mailto: link (a "?" in it could add a subject or a copy).
    ...(/^[\w.+-]+@[\w.-]+$/.test(email) ? { button: { label: `Reply to ${line(name, 40)}`, url: `mailto:${email}` } } : {}),
    footer: "Sent by the Request a demo form on unspool.cc/teams.",
  });
  // Both channels, independently: the request succeeds if either one got through.
  let emailed = false;
  if (emailConfigured() && to.length) {
    for (const addr of to) {
      const err = await sendEmail({ to: addr, ...mail });
      if (err) console.error("[demo-request] email failed", err); else emailed = true;
    }
  }
  // sendAlertText returns no errors when nothing is configured, so only count it when an alert channel exists.
  const alerted = textAlertsConfigured() && (await sendAlertText("Unspool demo request", `${line(company, 60)} (${teamSize}): ${line(name, 40)}, ${email}`).then((errs) => errs.length === 0).catch(() => false));
  if (!emailed && !alerted) {
    console.error("[demo-request] no channel delivered", { company, teamSize });
    return error(502, "Couldn't send your request. Please try again in a minute.");
  }
  return json({ ok: true });
}
