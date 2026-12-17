// Which visit a sign-up or a finished checkout belongs to, for the owner panel (read by src/lib/visits.ts).
//
// The visit log only marked a sign-up when the page sent "signup_done", which only the email form does. Google and
// Apple sign-ups leave for the provider's page and come back signed in through /auth/callback, so their visits never
// said so (Dec 2026: 27 of 29 new accounts in three days, none marked). Checkouts finish on Stripe's page and are
// recorded by its webhook (public.checkout_events), with nothing on the visit. Both are worked out here from times:
// when the account was made, and when each checkout completed.
//
// No imports, so it can be tested on its own.

export type CreditVisit = { id: string; user_id: string | null; started_at: string; last_seen_at: string; signed_up: boolean };
export type CompletedCheckout = { user_id: string | null; at: string; kind: string | null };

/** An account made up to this long before a visit started still counts as made in it (the tab a provider sends people back to). */
export const SIGNUP_LEAD_MS = 2 * 60_000;
/** A visit whose last event came this long before the account was made can still be the one it was made in. */
export const SIGNUP_LAG_MS = 10 * 60_000;
/** A checkout completed up to this long after a visit's last event still belongs to it (Stripe's page, bank checks). */
export const PAID_LAG_MS = 2 * 3600_000;

const ms = (iso: string) => Date.parse(iso);

/** The visits of each account, oldest first. */
function byUser<T extends { user_id: string | null; started_at: string }>(visits: T[]) {
  const map = new Map<string, T[]>();
  for (const v of visits) {
    if (!v.user_id) continue;
    const list = map.get(v.user_id) ?? [];
    list.push(v);
    map.set(v.user_id, list);
  }
  for (const list of map.values()) list.sort((a, b) => ms(a.started_at) - ms(b.started_at));
  return map;
}

/**
 * The ids of the visits each account was made in, one per account, for accounts whose own visits don't already say so.
 * It is the account's visit that was going when the account was made (started by then, its last event after or shortly
 * before); failing that, the one that started within two minutes after it. Logins to older accounts never count: the
 * account has to be made during, or just before, the visit.
 */
export function signupVisitIds(visits: CreditVisit[], createdAt: Map<string, string>): Set<string> {
  const ids = new Set<string>();
  for (const [user, list] of byUser(visits)) {
    if (list.some((v) => v.signed_up)) continue;
    const at = createdAt.get(user);
    if (!at) continue;
    const made = ms(at);
    const near = list.filter((v) => ms(v.started_at) <= made + SIGNUP_LEAD_MS && ms(v.last_seen_at) >= made - SIGNUP_LAG_MS);
    const during = near.filter((v) => ms(v.started_at) <= made);
    const pick = during.length ? during[during.length - 1] : near[0];
    if (pick) ids.add(pick.id);
  }
  return ids;
}

type TrailEvent = { t: number; name: string; detail?: string };

/**
 * A credited sign-up visit's trail with its "Account created" step (signup_done) put in at the moment the account was
 * made, naming the provider from the "Continue with" tap before it when there is one. Unchanged if it already has one.
 */
export function withSignupStep<E extends TrailEvent>(events: E[], startedAt: string, createdAt: string): (E | TrailEvent)[] {
  if (events.some((e) => e.name === "signup_done")) return events;
  const t = Math.max(0, ms(createdAt) - ms(startedAt));
  const tap = events.filter((e) => e.name === "auth_social" && e.t <= t).pop();
  const step: TrailEvent = tap?.detail ? { t, name: "signup_done", detail: tap.detail } : { t, name: "signup_done" };
  const at = events.findIndex((e) => e.t > t);
  return at < 0 ? [...events, step] : [...events.slice(0, at), step, ...events.slice(at)];
}

/** "trial" < anything that took money: a visit with both shows the payment. */
const rank = (kind: string) => (kind === "trial" ? 1 : 2);

/**
 * Completed checkouts by visit id: each one goes to its account's latest visit that had started by the time it
 * completed and was still going within two hours of it (Stripe sends people back to the tab they left). The value is
 * the checkout's kind ("trial", "subscription", "topup", or "completed" when Stripe's session didn't say).
 */
export function paidVisitKinds(visits: CreditVisit[], checkouts: CompletedCheckout[]): Map<string, string> {
  const users = byUser(visits);
  const kinds = new Map<string, string>();
  for (const c of checkouts) {
    if (!c.user_id) continue;
    const done = ms(c.at);
    const list = (users.get(c.user_id) ?? []).filter((v) => ms(v.started_at) <= done && ms(v.last_seen_at) >= done - PAID_LAG_MS);
    const visit = list[list.length - 1];
    if (!visit) continue;
    const kind = c.kind || "completed";
    const prev = kinds.get(visit.id);
    if (!prev || rank(kind) > rank(prev)) kinds.set(visit.id, kind);
  }
  return kinds;
}
