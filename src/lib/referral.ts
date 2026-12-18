import "server-only";
import { cookies } from "next/headers";
import { emailProblem } from "./blocked-email";
import { siteUrl } from "./config";
import { entitlementFor } from "./credits";
import { experimentConfig, expired, resolveExperiments, VISITOR_COOKIE, type ExperimentWho } from "./experiments";
import { networkOf } from "./network";
import {
  easternMonthStart,
  hashId,
  INVITE_COOKIE,
  newReferralCode,
  normalizeEmail,
  parseReferralSettings,
  readInviteCookie,
  REFERRAL_CODE,
  REFERRAL_DEFAULTS,
  rewardVerdict,
  type ReferralSettings,
  type ReferralSummary,
} from "./referral-code";
import { adminClient } from "./supabase/admin";
import { clientIpHash, withStoredView, type Profile } from "./viewer";

// The referral loop, behind a switch that is off until the owner turns it on (public.app_settings.referrals):
// 1. every account has an invite link, /i/<code> (the Studio's invite card shows it);
// 2. opening it keeps the code and the time in a signed cookie (src/app/api/referral/open);
// 3. an account made in that browser afterwards is recorded as invited (attributeReferral, at sign-in);
// 4. when one of the friend's reels has been made, the abuse rules run once and, if they pass, both sides get
//    `reward` free reels as top-up credits in the ledger (rewardReferralForDocument, from the pipeline).
// Never at sign-up, at most `monthlyCap` rewards per inviter a calendar month, and never twice for one account.
//
// Card 14 of the owner's design PDF is an A/B test on top of the switch: public.experiments row 'referrals'. Both
// must be on. Control (and everyone while the test is off) sees no invite card; test sees #26's card. New invites
// (the /i/<code> link noting a browser, an account recorded as invited) need both switches; a friend already recorded
// as invited is still paid while the master switch is on, so pausing the test never takes back a promised reward.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SETTINGS_TTL = 30_000;
/**
 * A read that can't work until something changes (no column before the migration, or Supabase not configured) is kept
 * for 5 minutes, not asked again twice a minute. Any other failure (a timeout, the API reloading its schema after a
 * migration) is asked again after 30 s like a good read, so a moment's hiccup doesn't switch referrals off for minutes.
 */
const FAILED_TTL = 5 * 60_000;
/** Postgres "no such column" (and PostgREST's own name for it): the settings column isn't there yet. */
const NO_COLUMN = new Set(["42703", "PGRST204"]);
let settingsCache: { at: number; ttl: number; value: ReferralSettings } | null = null;
let settingsWarned = false;

/** The switch and its numbers, read at most every 30 s per server instance. A failed read means off. Never throws. */
export async function referralSettings(): Promise<ReferralSettings> {
  if (settingsCache && Date.now() - settingsCache.at < settingsCache.ttl) return settingsCache.value;
  let value = REFERRAL_DEFAULTS;
  let ttl = SETTINGS_TTL;
  try {
    const { data, error } = await adminClient().from("app_settings").select("referrals").eq("id", true).maybeSingle();
    // Before the migration adds the column the read fails: off, said once per instance.
    if (error) {
      if (NO_COLUMN.has(error.code)) ttl = FAILED_TTL;
      if (!settingsWarned) console.warn("[referral] settings unavailable, referrals stay off:", error.message);
      settingsWarned = true;
    } else value = parseReferralSettings((data as { referrals?: unknown } | null)?.referrals);
  } catch (err) {
    // adminClient() throws when Supabase isn't configured (previews): that won't change by itself either.
    ttl = FAILED_TTL;
    if (!settingsWarned) console.warn("[referral] settings unavailable, referrals stay off:", (err as Error)?.message);
    settingsWarned = true;
  }
  settingsCache = { at: Date.now(), ttl, value };
  return value;
}

/**
 * The referrals A/B test is running or forced to its test arm (public.experiments, read at most every 30 s). Off, ended,
 * forced to control or a failed read: no new invites. Never throws.
 */
export async function referralTestLive(): Promise<boolean> {
  try {
    const row = (await experimentConfig()).get("referrals");
    return Boolean(row?.enabled && !expired(row) && row.forced_variant !== "control");
  } catch {
    return false;
  }
}

/** New invites need both: the master switch (app_settings.referrals) and the A/B test (experiments 'referrals'). */
export async function referralsOpen(): Promise<{ open: boolean; settings: ReferralSettings }> {
  const settings = await referralSettings();
  return { open: settings.enabled && (await referralTestLive()), settings };
}

/**
 * This signed-in viewer's arm of the referrals test, logged as an exposure (once per browser) while the test runs: the
 * Studio asks on every visit, whichever arm, so both arms are counted the same way. "test" shows the invite card.
 */
export async function referralArm(who: ExperimentWho): Promise<{ show: boolean; fresh: { key: "referrals"; variant: "control" | "test" }[] }> {
  try {
    const { variants, fresh } = await resolveExperiments(who, { record: ["referrals"], createVisitor: true });
    return { show: variants.referrals === "test", fresh: fresh.filter((f): f is { key: "referrals"; variant: "control" | "test" } => f.key === "referrals") };
  } catch (err) {
    console.error("[referral] experiment arm failed", err);
    return { show: false, fresh: [] };
  }
}

/** For tests: forget the cached settings. */
export function clearReferralSettingsCache() {
  settingsCache = null;
}

/** The account's invite code, made the first time it's asked for. Null when it can't be read or made. */
export async function referralCodeFor(userId: string): Promise<string | null> {
  const db = adminClient();
  const read = async () => (await db.from("referral_codes").select("code").eq("user_id", userId).maybeSingle<{ code: string }>()).data?.code ?? null;
  const have = await read();
  if (have) return have;
  for (let i = 0; i < 3; i++) {
    const { error } = await db.from("referral_codes").insert({ user_id: userId, code: newReferralCode() });
    if (!error) return read();
    if (error.code !== "23505") {
      console.error("[referral] couldn't make an invite code", error);
      return null;
    }
    // This account's row made by a request running at the same time, or (very unlikely) a code already taken.
    const again = await read();
    if (again) return again;
  }
  return null;
}

/** The account an invite code belongs to, or null. */
export async function referrerOf(code: string): Promise<string | null> {
  if (!REFERRAL_CODE.test(code)) return null;
  const { data } = await adminClient().from("referral_codes").select("user_id").eq("code", code).maybeSingle<{ user_id: string }>();
  return data?.user_id ?? null;
}

/** The salted hash of a raw IP address, the same one clientIpHash() gives (documents.ip_hash, usage_events.ip_hash). */
async function networkHash(ip: string | null | undefined): Promise<string | null> {
  if (!ip) return null;
  const salt = process.env.IP_HASH_SALT ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "unspool";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${networkOf(ip.trim())}`));
  return Buffer.from(digest).toString("hex").slice(0, 32);
}

/** This request's browser id (the long-lived visitor cookie), or null. */
async function browserId(): Promise<string | null> {
  const vid = (await cookies()).get(VISITOR_COOKIE)?.value;
  return vid && UUID.test(vid) ? vid.toLowerCase() : null;
}

/**
 * Note the network and browser the inviter is using (when they open their invite card), so a friend later seen on one
 * of them earns nothing: the visit log only goes back 90 days and the uploads only show networks they uploaded from.
 */
async function noteInviterBrowser(userId: string) {
  const db = adminClient();
  const [network, vid] = await Promise.all([clientIpHash(), browserId()]);
  const device = vid ? await hashId("device", vid) : null;
  const { data } = await db.from("referral_codes").select("seen_networks,seen_devices").eq("user_id", userId).maybeSingle<{ seen_networks: string[] | null; seen_devices: string[] | null }>();
  if (!data) return;
  const add = (list: string[] | null, v: string | null) => (v ? [v, ...(list ?? []).filter((x) => x !== v)].slice(0, 10) : (list ?? []));
  const nets = add(data.seen_networks, network);
  const devs = add(data.seen_devices, device);
  if (nets[0] === data.seen_networks?.[0] && devs[0] === data.seen_devices?.[0]) return;
  const { error } = await db.from("referral_codes").update({ seen_networks: nets, seen_devices: devs }).eq("user_id", userId);
  if (error) console.error("[referral] couldn't note the inviter's browser", error);
}

/**
 * Someone signed in or up in this browser (the claim step after a password sign-in or sign-up, or the auth callback
 * after Apple, Google or an email link). If the browser opened someone's invite link before this account was made,
 * record that the account was invited (once per account, ever). Nothing is paid here: that waits for the friend's
 * first reel. The invite cookie is used up by the first account that signs in on the browser. Never throws.
 */
export async function attributeReferral(userId: string): Promise<void> {
  try {
    const jar = await cookies();
    const raw = jar.get(INVITE_COOKIE)?.value;
    if (!raw) return;
    try {
      jar.delete(INVITE_COOKIE);
    } catch {
      // Outside a route handler: the cookie expires on its own.
    }
    if (!(await referralsOpen()).open) return;
    const invite = await readInviteCookie(raw);
    if (!invite) return;
    const referrerId = await referrerOf(invite.code);
    if (!referrerId || referrerId === userId) return;
    const db = adminClient();
    const { data: auth } = await db.auth.admin.getUserById(userId);
    // Only an account made after the link was opened: an existing account signing in here isn't a new friend.
    if (!(Date.parse(auth?.user?.created_at ?? "") > invite.openedAt)) return;
    const vid = await browserId();
    // The browser has already been signed in to a different account (the visit log): earns nothing later.
    let deviceShared = false;
    if (vid) {
      const { data: other } = await db.from("visits").select("user_id").eq("visitor_id", vid).not("user_id", "is", null).neq("user_id", userId).limit(1);
      deviceShared = Boolean(other?.length);
    }
    const email = normalizeEmail(auth?.user?.email);
    const { error } = await db.from("referrals").insert({
      referrer_id: referrerId,
      friend_id: userId,
      code: invite.code,
      opened_at: new Date(invite.openedAt).toISOString(),
      friend_email_hash: email ? await hashId("email", email) : null,
      friend_network: await clientIpHash(),
      friend_device: vid ? await hashId("device", vid) : null,
      device_shared: deviceShared,
    });
    // 23505: this account was already attributed (one referral per account, first one wins).
    if (error && error.code !== "23505") console.error("[referral] attribution failed", error);
  } catch (err) {
    console.error("[referral] attribution failed", err);
  }
}

type ReferralRow = {
  id: string;
  referrer_id: string;
  friend_id: string | null;
  friend_email_hash: string | null;
  opened_at: string;
  friend_network: string | null;
  friend_device: string | null;
  device_shared: boolean | null;
};

/** The ledger an account's reward lands in: the same one a bought top-up does (lib/stripe.ts topupSubject). */
async function ledgerSubject(userId: string) {
  const { data } = await adminClient().from("profiles").select("*").eq("id", userId).maybeSingle<Profile>();
  return data ? entitlementFor(withStoredView(data)).subject : `u:${userId}`;
}

const hashes = async (values: (string | null | undefined)[], hash: (v: string) => Promise<string | null>) =>
  (await Promise.all([...new Set(values.filter((v): v is string => Boolean(v)))].map(hash))).filter((h): h is string => Boolean(h));

export type RewardOutcome = "off" | "none" | "busy" | "rejected" | "rewarded" | "capped" | "done" | "error";

/**
 * One of a document's reels has just been made. If the document's owner was invited and is still waiting for the
 * reward, claim it (so a retry or a second job pays nothing), check the abuse rules, then pay both sides in one SQL
 * call that also holds the monthly cap. A claim that fails part-way is taken again by a later reel after 15 minutes.
 * Called from the pipeline; never throws.
 */
export async function rewardReferralForDocument(documentId: string): Promise<RewardOutcome> {
  try {
    const settings = await referralSettings();
    if (!settings.enabled) return "off";
    const db = adminClient();
    const { data: doc } = await db.from("documents").select("user_id,test_mode,ip_hash").eq("id", documentId).maybeSingle<{ user_id: string | null; test_mode: boolean | null; ip_hash: string | null }>();
    // Signed-out previews have no account yet, and the owner's test mode never counts.
    if (!doc?.user_id || doc.test_mode) return "none";
    const friendId = doc.user_id;
    // Most accounts were never invited: a cheap look before claiming.
    const { data: waiting } = await db.from("referrals").select("id").eq("friend_id", friendId).in("status", ["pending", "claimed"]).limit(1);
    if (!waiting?.length) return "none";
    // A reel really was made (a stopped reel's job can end here without saving it).
    const { data: made } = await db.from("reels").select("id").eq("document_id", documentId).eq("status", "ready").limit(1);
    if (!made?.length) return "none";
    const { data: claimedRows, error: claimErr } = await db.rpc("claim_referral", { p_friend: friendId });
    const ref = (Array.isArray(claimedRows) ? claimedRows[0] : claimedRows) as ReferralRow | null | undefined;
    if (claimErr) console.error("[referral] claim failed", claimErr);
    if (claimErr || !ref?.id) return "busy";

    const referrerId = ref.referrer_id;
    const [friend, referrer, code, refDocs, refUsage, refVisits, friendVisits, friendUsage, sameEmail] = await Promise.all([
      db.auth.admin.getUserById(friendId),
      db.auth.admin.getUserById(referrerId),
      db.from("referral_codes").select("seen_networks,seen_devices").eq("user_id", referrerId).maybeSingle<{ seen_networks: string[] | null; seen_devices: string[] | null }>(),
      db.from("documents").select("ip_hash").eq("user_id", referrerId).order("created_at", { ascending: false }).limit(100),
      db.from("usage_events").select("ip_hash").eq("user_id", referrerId).order("created_at", { ascending: false }).limit(200),
      db.from("visits").select("visitor_id,ip").eq("user_id", referrerId).order("started_at", { ascending: false }).limit(200),
      db.from("visits").select("visitor_id,ip").eq("user_id", friendId).order("started_at", { ascending: false }).limit(50),
      db.from("usage_events").select("ip_hash").eq("user_id", friendId).order("created_at", { ascending: false }).limit(50),
      ref.friend_email_hash
        ? db.from("referrals").select("id").eq("friend_email_hash", ref.friend_email_hash).eq("status", "rewarded").neq("id", ref.id).limit(1)
        : Promise.resolve({ data: [] as { id: string }[] }),
    ]);
    const friendUser = friend.data?.user;
    const friendEmail = friendUser?.email ?? null;
    const refVisitRows = (refVisits.data ?? []) as { visitor_id: string | null; ip: string | null }[];
    const friendVisitRows = (friendVisits.data ?? []) as { visitor_id: string | null; ip: string | null }[];
    const ipHashes = (rows: unknown) => ((rows ?? []) as { ip_hash: string | null }[]).map((r) => r.ip_hash).filter((h): h is string => Boolean(h));
    const verdict = rewardVerdict({
      friendCreatedAt: Date.parse(friendUser?.created_at ?? ""),
      openedAt: Date.parse(ref.opened_at),
      friendEmail,
      referrerEmail: referrer.data?.user?.email ?? null,
      // A temporary inbox (on the list, or caught by its mail server), or an address that can't take mail.
      emailProblem: friendEmail ? await emailProblem(friendEmail).catch(() => null) : null,
      friendDevices: [ref.friend_device ?? "", ...(await hashes(friendVisitRows.map((v) => v.visitor_id?.toLowerCase()), (v) => hashId("device", v)))],
      referrerDevices: [...(code.data?.seen_devices ?? []), ...(await hashes(refVisitRows.map((v) => v.visitor_id?.toLowerCase()), (v) => hashId("device", v)))],
      friendNetworks: [ref.friend_network ?? "", doc.ip_hash ?? "", ...ipHashes(friendUsage.data), ...(await hashes(friendVisitRows.map((v) => v.ip), networkHash))],
      referrerNetworks: [...(code.data?.seen_networks ?? []), ...ipHashes(refDocs.data), ...ipHashes(refUsage.data), ...(await hashes(refVisitRows.map((v) => v.ip), networkHash))],
      deviceShared: Boolean(ref.device_shared),
      emailRewardedBefore: Boolean(sameEmail.data?.length),
    });
    if (!verdict.ok) {
      await db.from("referrals").update({ status: "rejected", reject_reason: verdict.reason }).eq("id", ref.id).eq("status", "claimed");
      console.log("[referral] no reward", ref.id, verdict.reason);
      return "rejected";
    }
    const [referrerSubject, friendSubject] = await Promise.all([ledgerSubject(referrerId), ledgerSubject(friendId)]);
    const { data: granted, error: grantErr } = await db.rpc("grant_referral_reward", {
      p_referral: ref.id,
      p_reward: settings.reward,
      p_monthly_cap: settings.monthlyCap,
      p_referrer_subject: referrerSubject,
      p_friend_subject: friendSubject,
    });
    if (grantErr || typeof granted !== "string") {
      // Left claimed: a later reel takes it again after 15 minutes (the ledger rows are keyed, so never twice).
      console.error("[referral] grant failed", ref.id, grantErr);
      return "error";
    }
    console.log("[referral]", granted, ref.id);
    return granted === "ok" ? "rewarded" : granted === "capped" ? "capped" : "done";
  } catch (err) {
    console.error("[referral] reward check failed", documentId, err);
    return "error";
  }
}

/** The signed-in account's invite link and how it's going. Off (or a failed read): { enabled: false }. */
export async function referralSummary(userId: string): Promise<ReferralSummary> {
  const settings = await referralSettings();
  if (!settings.enabled) return { enabled: false };
  const code = await referralCodeFor(userId);
  if (!code) return { enabled: false };
  await noteInviterBrowser(userId).catch((err) => console.error("[referral] noting the inviter's browser failed", err));
  const db = adminClient();
  const [{ data: mine }, { data: own }] = await Promise.all([
    db.from("referrals").select("status,rewarded_at").eq("referrer_id", userId).limit(1000),
    db.from("referrals").select("status").eq("friend_id", userId).maybeSingle<{ status: string }>(),
  ]);
  const rows = (mine ?? []) as { status: string; rewarded_at: string | null }[];
  const month = easternMonthStart();
  return {
    enabled: true,
    code,
    url: `${siteUrl()}/i/${code}`,
    reward: settings.reward,
    monthlyCap: settings.monthlyCap,
    rewarded: rows.filter((r) => r.status === "rewarded").length,
    rewardedThisMonth: rows.filter((r) => r.status === "rewarded" && Date.parse(r.rewarded_at ?? "") >= month).length,
    waiting: rows.filter((r) => r.status === "pending" || r.status === "claimed").length,
    invited: own?.status === "rewarded" ? "rewarded" : own && (own.status === "pending" || own.status === "claimed") ? "waiting" : null,
  };
}
