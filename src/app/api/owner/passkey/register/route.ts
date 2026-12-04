import { generateRegistrationOptions, verifyRegistrationResponse } from "@simplewebauthn/server";
import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import { error, json } from "@/lib/http";
import { sendAlertText } from "@/lib/alert-text";
import { emailConfigured, letter, sendEmail } from "@/lib/email";
import { ownerEmails } from "@/lib/owner";
import { STEP_UP_MESSAGE, listPasskeys, ownerAudit, ownerStepUp, relyingParty, setChallenge, setUnlocked, takeChallenge } from "@/lib/owner-passkey";
import { adminClient } from "@/lib/supabase/admin";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/**
 * Only the verified, signed-in owner, freshly confirmed (Face ID, or a sign-in in the last few minutes once a passkey
 * exists): a passkey is a permanent password-free way in, so an open or stolen session must not be able to add one.
 */
async function owner() {
  const viewer = await getViewer();
  if (!viewer.isOwner || !viewer.realUserId || !viewer.realEmail) return null;
  const keys = await listPasskeys();
  return { viewer, keys, fresh: await ownerStepUp(viewer.realUserId) };
}

/** GET: options to set up Face ID on this device. POST: verify and save it. */
export async function GET() {
  const o = await owner().catch(() => null);
  if (!o) return error(404, "Not found");
  if (!o.fresh) return error(403, STEP_UP_MESSAGE, { code: "step_up" });
  const { rpID } = await relyingParty();
  const options = await generateRegistrationOptions({
    rpName: "Unspool owner panel",
    rpID,
    userName: o.viewer.realEmail!,
    userDisplayName: "Unspool owner",
    attestationType: "none",
    excludeCredentials: o.keys.map((k) => ({ id: k.id, transports: k.transports as AuthenticatorTransport[] })),
    authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "required", userVerification: "required" },
  });
  if (!(await setChallenge("reg", options.challenge))) return error(503, "Face ID isn't configured on the server.");
  return json(options);
}

export async function POST(req: Request) {
  const o = await owner().catch(() => null);
  if (!o) return error(404, "Not found");
  if (!o.fresh) return error(403, STEP_UP_MESSAGE, { code: "step_up" });
  const expectedChallenge = await takeChallenge("reg");
  if (!expectedChallenge) return error(400, "That took too long. Try again.");
  const body = (await req.json().catch(() => null)) as { response?: RegistrationResponseJSON; device?: string } | null;
  if (!body?.response) return error(400, "Bad request");
  const { rpID, origins } = await relyingParty();
  const result = await verifyRegistrationResponse({ response: body.response, expectedChallenge, expectedOrigin: origins, expectedRPID: rpID, requireUserVerification: true }).catch(() => null);
  if (!result?.verified) return error(400, "Couldn't verify Face ID. Try again.");
  const c = result.registrationInfo.credential;
  const { error: e } = await adminClient()
    .from("owner_passkeys")
    .insert({ id: c.id, email: o.viewer.realEmail!.toLowerCase(), public_key: Buffer.from(c.publicKey).toString("base64url"), counter: c.counter, transports: c.transports ?? [], device: (body.device ?? "").slice(0, 80) || null });
  if (e) return error(500, "Couldn't save it.");
  await setUnlocked(o.viewer.realUserId!);
  const device = (body.device ?? "").slice(0, 80) || "a new device";
  await ownerAudit(o.viewer.realUserId, "passkey_added", c.id.slice(0, 24), { device });
  // Tell the owner on every channel: a device they didn't add is a break-in they must know about straight away.
  const note = `Face ID for the Unspool owner panel was just added on ${device}. If this wasn't you, delete the passkey row from owner_passkeys in Supabase and sign out everywhere.`;
  const mail = letter({
    subject: "Unspool: a Face ID device was added to the owner panel",
    tone: "alert",
    hero: "security",
    heroAlt: "New Face ID device added",
    headline: "A Face ID device was added",
    body: [`Face ID for the Unspool owner panel was just added on ${device}.`],
    after: ["If this wasn't you, delete the passkey row from owner_passkeys in Supabase and sign out everywhere."],
    footer: "Automatic security alert from Unspool.",
  });
  if (emailConfigured()) for (const addr of ownerEmails()) await sendEmail({ to: addr, ...mail }).catch(() => undefined);
  await sendAlertText("Unspool: owner Face ID added", note.slice(0, 300)).catch(() => undefined);
  return json({ ok: true });
}
