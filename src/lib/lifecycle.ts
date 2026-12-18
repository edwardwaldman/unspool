import "server-only";
import { siteUrl } from "./config";
import { emailConfigured, sendTracked, validEmail, type Mail } from "./email";
import { excludedFromResults } from "./experiments";
import { pickUpLetter, reelsWaitingLetter } from "./lifecycle-letters";
import { ANY_KIND_GAP_HOURS, PICK_UP, planLifecycle, type AccountFacts, type DocFacts, type LifecycleKind, type PlannedEmail, type SentFacts, type SkipReason } from "./lifecycle-rules";
import { lifecycleEmailsOn } from "./settings";
import { adminClient } from "./supabase/admin";
import { unsubscribeUrl } from "./unsubscribe";

// Lifecycle emails, sent from the daily cleanup cron (app/api/cron/cleanup) only while the owner's switch is on
// (public.app_settings.lifecycle_emails, off by default; lib/settings.ts). Who qualifies is lib/lifecycle-rules.ts; the
// letters are lib/lifecycle-letters.ts. Each email is claimed first (claim_lifecycle_email, which re-checks the limits
// inside one transaction with the account's row locked), so two runs at once send it once; a failed send gives the
// claim back. The cron runs at 04:17 UTC, outside every send window in the Americas and Europe, so most emails are
// handed to Resend scheduled for the start of the recipient's window (lib/lifecycle-rules.ts, sendTimeFor).
// Unsubscribes and the owner's exclusions work exactly as for the checkout nudge: email_unsubscribes is checked, the
// owner and owner test accounts are skipped, and every email carries the one-click List-Unsubscribe link.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** At most this many emails a run: Resend takes a few requests a second, and the cron shares its 300 s. */
export const MAX_PER_RUN = 50;
/** Between two sends, to stay under Resend's default 2 requests a second. */
const PAUSE_MS = 600;

export type LifecycleStore = {
  /** Everyone who might qualify on this run, with the facts the rules need. */
  load(now: Date): Promise<AccountFacts[]>;
  /** Claim one email (row in public.lifecycle_emails): its id, or null when the limits or an earlier claim say no. */
  claim(p: PlannedEmail): Promise<number | null>;
  /** The send failed: give the claim back, so a later run can try again. */
  release(id: number): Promise<void>;
  /** Resend accepted it: remember its id (a scheduled email can be cancelled with a full-access key). */
  sent(id: number, resendId: string): Promise<void>;
};

export type LifecycleDeps = {
  on: () => Promise<boolean>;
  configured: () => boolean;
  store: LifecycleStore;
  send: (m: Mail, at?: Date) => Promise<{ id: string } | { error: string }>;
  site: string;
  unsubscribeUrl: (email: string) => string;
  now?: () => Date;
  budgetMs?: number;
  maxPerRun?: number;
  pauseMs?: number;
};

/** Counts only: the cron's response and logs never carry an address or an account. */
export type LifecycleResult = {
  on: boolean;
  candidates: number;
  planned: number;
  sent: number;
  scheduled: number;
  notClaimed: number;
  failed: number;
  overCap: number;
  outOfTime: number;
  skipped: Partial<Record<SkipReason, number>>;
  byKind: Partial<Record<LifecycleKind, number>>;
  /** The cron had no time left for this step. */
  noTime?: boolean;
};

const empty = (on: boolean): LifecycleResult => ({ on, candidates: 0, planned: 0, sent: 0, scheduled: 0, notClaimed: 0, failed: 0, overCap: 0, outOfTime: 0, skipped: {}, byKind: {} });

/** The email for one planned send. */
export function mailFor(p: PlannedEmail, site: string, unsubscribe: string): Mail {
  const url = `${site}/s/${p.doc.id}`;
  const body =
    p.kind === "reels_waiting"
      ? reelsWaitingLetter({ title: p.doc.title, reelCount: p.doc.reelCount, readyReels: p.doc.readyReels, url, unsubscribe })
      : pickUpLetter({ title: p.doc.title, reelCount: p.doc.reelCount, url, studioUrl: `${site}/studio`, unsubscribe });
  return { to: p.email, ...body };
}

/** One run: plan, then claim and send each email in turn. Never throws for one account's failure. */
export async function runLifecycle(deps: LifecycleDeps): Promise<LifecycleResult> {
  if (!(await deps.on())) return empty(false);
  if (!deps.configured()) return empty(true);
  const now = deps.now ?? (() => new Date());
  const began = Date.now();
  const budget = deps.budgetMs ?? 45_000;
  // The cron's earlier steps used up its time: nothing this run (tomorrow's run looks again).
  if (budget <= 0) return { ...empty(true), noTime: true };
  const accounts = await deps.store.load(now());
  const { planned, skipped, overCap } = planLifecycle(accounts, now(), deps.maxPerRun ?? MAX_PER_RUN);
  const out: LifecycleResult = { ...empty(true), candidates: accounts.length, planned: planned.length, skipped, overCap };
  for (let i = 0; i < planned.length; i++) {
    if (Date.now() - began > budget) {
      out.outOfTime = planned.length - i;
      break;
    }
    const p = planned[i];
    const id = await deps.store.claim(p).catch((err: unknown) => {
      console.error("[lifecycle] claim failed", err instanceof Error ? err.message : String(err));
      return null;
    });
    if (id == null) {
      out.notClaimed++;
      continue;
    }
    // Sent now when the window is open (or opens within a couple of minutes), else scheduled for its start.
    const at = p.sendAt.getTime() - now().getTime() > 2 * 60_000 ? p.sendAt : undefined;
    const res = await deps.send(mailFor(p, deps.site, deps.unsubscribeUrl(p.email)), at).catch((err: unknown) => ({ error: err instanceof Error ? err.message : String(err) }));
    if ("error" in res) {
      console.error("[lifecycle] send failed", p.kind, res.error);
      out.failed++;
      await deps.store.release(id).catch((err: unknown) => console.error("[lifecycle] release failed", err instanceof Error ? err.message : String(err)));
    } else {
      if (at) out.scheduled++;
      else out.sent++;
      out.byKind[p.kind] = (out.byKind[p.kind] ?? 0) + 1;
      await deps.store.sent(id, res.id).catch((err: unknown) => console.error("[lifecycle] marking sent failed", err instanceof Error ? err.message : String(err)));
    }
    if (deps.pauseMs !== 0 && i < planned.length - 1) await new Promise((r) => setTimeout(r, deps.pauseMs ?? PAUSE_MS));
  }
  return out;
}

const iso = (ms: number) => new Date(ms).toISOString();
const chunks = <T>(list: T[], n: number) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
/** Each account's documents kept for the rules: the newest few (the latest for "pick up", recent ones for "waiting"). */
const DOCS_PER_ACCOUNT = 5;
/** Accounts looked at in one run, at most (the newest documents' owners first). */
const MAX_CANDIDATES = 2000;

type DocRow = { id: string; user_id: string; title: string | null; reel_count: number | null; created_at: string; reached_reel: number | null };
type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/**
 * Every row of a query, 1000 at a time: the API returns at most 1000 rows a request whatever .limit() asks for, and
 * a silently cut list would undercount reels, miss accounts or miss an earlier email. Throws on a failed read.
 */
async function every<T>(page: (from: number, to: number) => Page<T>, maxPages = 50): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < maxPages; i++) {
    const { data, error } = await page(i * 1000, i * 1000 + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) break;
  }
  return out;
}

/** The database side, through the service-role client. Any failed read throws: the run sends nothing rather than guess. */
export const supabaseStore: LifecycleStore = {
  async load(now) {
    const db = adminClient();
    const t = now.getTime();
    const must = <T>(r: { data: T | null; error: { message: string } | null }) => {
      if (r.error) throw new Error(r.error.message);
      return (r.data ?? []) as T;
    };
    // Who might qualify: owners of documents made in the last two days ("waiting"), and accounts whose latest visit
    // was 2 to 90 days ago ("pick up": the rules decide on the exact send time, up to a day after this run).
    const recent = await every<{ user_id: string }>((from, to) =>
      db.from("documents").select("user_id").not("user_id", "is", null).eq("test_mode", false).in("status", ["ready", "scripting"]).gte("created_at", iso(t - 49 * HOUR)).order("created_at", { ascending: false }).order("id").range(from, to),
    );
    const lastSeen = new Map<string, string>();
    const visits = await every<{ user_id: string; last_seen_at: string }>((from, to) =>
      db.from("visits").select("user_id,last_seen_at").not("user_id", "is", null).gte("last_seen_at", iso(t - (PICK_UP.maxIdleHours + 24) * HOUR)).order("last_seen_at", { ascending: false }).order("id").range(from, to),
    );
    for (const v of visits) if (!lastSeen.has(v.user_id)) lastSeen.set(v.user_id, v.last_seen_at);
    const idle = [...lastSeen].filter(([, at]) => t - Date.parse(at) >= PICK_UP.idleHours * HOUR - DAY).map(([id]) => id);
    const ids = [...new Set([...recent.map((r) => r.user_id), ...idle])].slice(0, MAX_CANDIDATES);
    if (!ids.length) return [];

    // Their addresses, as the auth service has them now (confirmed, banned), a page of 1000 at a time.
    const wanted = new Set(ids);
    const auth = new Map<string, { email: string | null; confirmed: boolean; banned: boolean }>();
    for (let page = 1; page <= 50 && auth.size < wanted.size; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw new Error(error.message);
      const users = data?.users ?? [];
      for (const u of users) {
        if (!wanted.has(u.id)) continue;
        const email = u.email && validEmail(u.email) ? u.email : null;
        auth.set(u.id, { email, confirmed: Boolean(u.email_confirmed_at), banned: Boolean(u.banned_until && Date.parse(u.banned_until) > t) });
      }
      if (users.length < 1000) break;
    }

    const out: AccountFacts[] = [];
    // A few dozen ids per request: each id is ~40 characters of the request's address.
    for (const part of chunks(ids, 80)) {
      const [profiles, docs, sent] = await Promise.all([
        every<{ id: string; time_zone: string | null }>((from, to) => db.from("profiles").select("id,time_zone").in("id", part).order("id").range(from, to)),
        every<DocRow>((from, to) =>
          db.from("documents").select("id,user_id,title,reel_count,created_at,reached_reel").in("user_id", part).eq("test_mode", false).in("status", ["ready", "scripting"]).order("created_at", { ascending: false }).order("id").range(from, to),
        ),
        every<{ user_id: string; kind: LifecycleKind; send_at: string; document_id: string | null }>((from, to) =>
          db.from("lifecycle_emails").select("user_id,kind,send_at,document_id").in("user_id", part).gte("send_at", iso(t - 120 * DAY)).order("id").range(from, to),
        ),
      ]);
      const zone = new Map(profiles.map((p) => [p.id, p.time_zone]));
      const perUser = new Map<string, DocRow[]>();
      for (const d of docs) {
        const list = perUser.get(d.user_id) ?? [];
        if (list.length < DOCS_PER_ACCOUNT) perUser.set(d.user_id, [...list, d]);
      }
      const kept = [...perUser.values()].flat();
      const docIds = kept.map((d) => d.id);
      const reelRows: { document_id: string; status: string }[] = [];
      const progress: { user_id: string; document_id: string; reel_id: string; updated_at: string | null }[] = [];
      for (const few of chunks(docIds, 50)) {
        const [r, w] = await Promise.all([
          every<{ document_id: string; status: string }>((from, to) => db.from("reels").select("document_id,status").in("document_id", few).order("id").range(from, to)),
          // Only the owners' own watches count, so only theirs are read (a team's training can have many watchers).
          every<{ user_id: string; document_id: string; reel_id: string; updated_at: string | null }>((from, to) =>
            db.from("reel_progress").select("user_id,document_id,reel_id,updated_at").in("document_id", few).in("user_id", part).order("reel_id").order("user_id").range(from, to),
          ),
        ]);
        reelRows.push(...r);
        progress.push(...w);
      }
      const total = new Map<string, number>(), ready = new Map<string, number>(), watched = new Map<string, Set<string>>();
      for (const r of reelRows) {
        total.set(r.document_id, (total.get(r.document_id) ?? 0) + 1);
        if (r.status === "ready") ready.set(r.document_id, (ready.get(r.document_id) ?? 0) + 1);
      }
      const ownerOf = new Map(kept.map((d) => [d.id, d.user_id]));
      // Making a document or watching one of its reels is a visit too. The visit log can miss visits (its beacon is
      // rate-limited per network, as in a school, and can be blocked), and "Pick up where you left off" must never
      // tell a student who was here yesterday that it's been a few days. Only ever moves a known last visit later.
      const active = new Map<string, number>();
      const touch = (id: string, at: string | null) => {
        const ms = at ? Date.parse(at) : NaN;
        if (Number.isFinite(ms) && ms > (active.get(id) ?? 0)) active.set(id, ms);
      };
      for (const d of kept) touch(d.user_id, d.created_at);
      for (const w of progress) {
        if (ownerOf.get(w.document_id) !== w.user_id) continue; // a team member's watch isn't the owner's
        watched.set(w.document_id, (watched.get(w.document_id) ?? new Set()).add(w.reel_id));
        touch(w.user_id, w.updated_at);
      }
      const lastVisit = (id: string) => {
        const seen = lastSeen.get(id);
        if (!seen) return null; // no visit on record: "pick up" isn't sent at all
        const later = active.get(id) ?? 0;
        return later > Date.parse(seen) ? iso(later) : seen;
      };
      // Unsubscribed addresses among these (email_unsubscribes keeps them lower-cased). A failed read throws: never
      // "nobody unsubscribed" by accident.
      const emails = part.map((id) => auth.get(id)?.email?.toLowerCase().trim()).filter((e): e is string => Boolean(e));
      const unsub = new Set(emails.length ? must<{ email: string }[]>(await db.from("email_unsubscribes").select("email").in("email", emails)).map((u) => u.email.toLowerCase()) : []);
      const history = new Map<string, SentFacts[]>();
      for (const s of sent) {
        history.set(s.user_id, [...(history.get(s.user_id) ?? []), { kind: s.kind, sendAt: s.send_at, documentId: s.document_id }]);
      }
      for (const id of part) {
        const a = auth.get(id);
        const email = a?.email ?? null;
        const docFacts: DocFacts[] = (perUser.get(id) ?? []).map((d) => ({
          id: d.id,
          title: d.title,
          createdAt: d.created_at,
          reelCount: d.reel_count ?? total.get(d.id) ?? 0,
          readyReels: ready.get(d.id) ?? 0,
          watched: Math.max(watched.get(d.id)?.size ?? 0, d.reached_reel ?? 0),
        }));
        out.push({
          userId: id,
          email,
          confirmed: a?.confirmed ?? false,
          banned: a?.banned ?? false,
          unsubscribed: email ? unsub.has(email.toLowerCase().trim()) : false,
          excluded: excludedFromResults(email),
          timeZone: zone.get(id) ?? null,
          lastSeenAt: lastVisit(id),
          docs: docFacts,
          sent: history.get(id) ?? [],
        });
      }
    }
    return out;
  },

  async claim(p) {
    const { data, error } = await adminClient().rpc("claim_lifecycle_email", {
      p_user: p.userId,
      p_kind: p.kind,
      p_key: p.dedupeKey,
      p_document: p.doc.id,
      p_send_at: p.sendAt.toISOString(),
      p_gap_hours: ANY_KIND_GAP_HOURS,
      p_kind_gap_hours: p.kindGapHours,
      p_kind_since: p.kindSince,
      p_kind_max: p.kindMax,
    });
    if (error) throw new Error(error.message);
    return typeof data === "number" ? data : typeof data === "string" && /^\d+$/.test(data) ? Number(data) : null;
  },

  async release(id) {
    const { error } = await adminClient().from("lifecycle_emails").delete().eq("id", id).is("resend_id", null);
    if (error) throw new Error(error.message);
  },

  async sent(id, resendId) {
    const { error } = await adminClient().from("lifecycle_emails").update({ resend_id: resendId.slice(0, 100) }).eq("id", id);
    if (error) throw new Error(error.message);
  },
};

/** The cron's step: nothing at all unless the owner's switch is on and email is set up. Never throws. */
export async function sendLifecycleEmails(budgetMs = 45_000): Promise<LifecycleResult | { error: string }> {
  try {
    return await runLifecycle({ on: lifecycleEmailsOn, configured: emailConfigured, store: supabaseStore, send: sendTracked, site: siteUrl(), unsubscribeUrl, budgetMs });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error("[lifecycle] run failed", error);
    return { error };
  }
}
