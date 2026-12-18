"use client";

import Link from "next/link";
import { TerminalView } from "./terminal-view";
import { ExperimentsTile } from "./experiments-dashboard";
import { PurchasesCard } from "./purchases";
import { pct as speedPct, sec, useSpeed, type SpeedRange } from "./speed-data";
import type { PaywallHit } from "@/lib/visits";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FILE_ACCEPT } from "../upload/use-uploader";
import { startUpload } from "../upload/upload-store";
import { toast } from "../ui/toast";
import { useDraft } from "../ui/use-draft";

type Ip = { ip: string; country: string | null };
type CameFrom = { channel: string; via: string[]; landing: string | null; firstSeen: string | null };
export type Account = { id: string; email: string; provider: string; joined: string; lastIn: string | null; owner: boolean; test?: boolean; comp: string | null; subscription: string | null; documents: number; ips: Ip[]; cameFrom?: CameFrom };
type TrailEvent = { t: number; name: string; detail?: string };
export type Visit = { id: string; email: string | null; owner: boolean; ip: string | null; country: string | null; returning: boolean; checkout: boolean; signedUp: boolean; paid?: string | null; duration: number; at: string; referrer: string | null; device: string | null; ua?: string | null; events: TrailEvent[] };
export type StartCounts = { file: number; photo: number; topic: number; paste: number };
export type Address = { ip: string; country: string | null; emails: string[]; lastSeen: string; visits: number; shared: boolean };
export type BeforeSignup = {
  visits: number;
  medianStay: number;
  leftAtOnce: number;
  longest: number;
  list: { id: string; ip: string | null; country: string | null; at: string; duration: number; events: TrailEvent[] }[];
  stops: { key: string; label: string; count: number; leads: { trail: string; n: number }[] }[];
};
type DocReel = { id: string; index: number; title: string; status: string; error: string | null; attempts: number; at: string };
export type Doc = { id: string; file: string; email: string; status: string; error: string | null; ready: number; total: number | null; at: string; reels: DocReel[] };
type Lookup = {
  q: string;
  ipToEmails: { ip: string; country: string | null; emails: string[] }[];
  emailToIps: { email: string; ips: Ip[] }[];
  visits: { id: string; email: string | null; owner: boolean; ip: string | null; country: string | null; at: string; duration: number; events: TrailEvent[] }[];
};
type Outcomes = {
  groups: { key: string; count: number; accounts: { email: string; tier: string | null; interval: string | null; trialUsed: boolean; comp: string | null }[] }[];
  checkout: { pressed: number; trialing: number; paying: number };
};
export type Data = {
  build: string;
  funnel?: { since: string; signups: number; signupsPaywall: number; signupsTapped: number; sawPaywall: number; tapped: number; trials: number; paid: number; signupsTrials: number; signupsPaid: number; byProof: Record<"one" | "two" | "three", { people: number; tapped: number }> };
  paywall?: { stale: boolean; last24h: PaywallCount; sinceUpdate: PaywallCount & { since: string }; recent: PaywallHit[] };
  openAccess: boolean;
  stats: { accounts: number; paying: number; paid: number; trialing: number; pastDue?: number; comped: number; documents: number; readyReels: number };
  premium: { email: string; tier: string; interval: string; status: string; since: string | null; renews: string | null; next?: NextCharge }[];
  deployment: { name: string; on: boolean; hint: string }[];
  accounts: Account[];
  documents: Doc[];
  visits: Record<Segment, { stats: { visits: number; sawPricing: number; pressedCheckout: number; pressedPct: number; signedUp: number; completedCheckout: number }; recent: Visit[] }>;
  addresses: Address[];
  beforeSignup: BeforeSignup;
  starts?: { last90: StartCounts; last7: StartCounts; last1?: StartCounts };
  devices?: { last90: DeviceCounts; last7: DeviceCounts; last1?: DeviceCounts };
  social?: SocialData;
  daily?: { day: string; visitors: number }[];
  hourly?: { hour: string; visitors: number }[];
  /** Different browsers (each once) over the last 24 hourly bars and the last 7 / 30 / 90 Eastern days. */
  uniques?: { h24: number; d7: number; d30: number; d90: number };
  /** What the visit cards cover: the 90 days, or (past the read cap) from `from`. */
  coverage?: { since: string; from: string; visits: number; capped: boolean };
  arrivals?: Arrival[];
};

const ago = (iso: string | null) => {
  if (!iso) return "never";
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
};
const TIERS = ["free", "plus", "pro", "ultra"] as const;
const card = "rounded-[20px] border border-line bg-surface p-5";
type PaywallCount = { asks: number; people: number; tapped: number };
/** A subscriber's next payment, read live from Stripe (api/owner): when, how much, and whether it cancels instead. */
type NextCharge = { at: string | null; cents: number | null; currency: string; cancels: boolean; trial: boolean; started?: string | null; canceledAt?: string | null; why?: string | null };

/** How long after signing up someone pressed cancel: "12 min", "3h 5m", "2 days". */
const cancelledAfter = (n: NextCharge) => {
  if (!n.started || !n.canceledAt) return "";
  const m = Math.max(0, Math.round((Date.parse(n.canceledAt) - Date.parse(n.started)) / 60000));
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`;
  const d = Math.round(m / 1440);
  return `${d} day${d === 1 ? "" : "s"}`;
};
const money = (cents: number | null, currency: string) => (cents == null ? "" : new Intl.NumberFormat(undefined, { style: "currency", currency: currency.toUpperCase() }).format(cents / 100));
/** "in 21h", "in 3d", "overdue". */
const until = (iso: string | null) => {
  if (!iso) return "";
  const s = (Date.parse(iso) - Date.now()) / 1000;
  if (s < 0) return "overdue";
  if (s < 3600) return `in ${Math.max(1, Math.round(s / 60))}m`;
  if (s < 86400) return `in ${Math.round(s / 3600)}h`;
  return `in ${Math.round(s / 86400)}d`;
};

/**
 * Owner's call (Dec 9 2026): first thing on the panel, when someone last hit the paywall and what they did next, to
 * see straight away whether people still reach it (Dec 9: back to 1 free reel, and a replay of a free reel asks too).
 */
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "–");

/**
 * Owner's call (Dec 11 2026): what share of sign-ups reach the paywall, what share of those tap "Unlock", and whether
 * people who watched more reels before the paywall tap more often (more proof) or less.
 */
function PaywallFunnel({ data }: { data: NonNullable<Data["funnel"]> }) {
  const rows: [string, { people: number; tapped: number }][] = [
    ["Watched 1 reel first", data.byProof.one],
    ["Watched 2 reels first", data.byProof.two],
    ["Watched 3+ reels first", data.byProof.three],
  ];
  return (
    <section className={card} data-testid="paywall-funnel">
      <div className="label">Sign-up → paywall → unlock</div>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="border border-line p-3">
          <div className="font-mono text-[28px] leading-none">{pct(data.signupsPaywall, data.signups)}</div>
          <div className="mt-1 text-[12.5px] text-muted">of sign-ups reached the paywall ({data.signupsPaywall} of {data.signups})</div>
        </div>
        <div className="border border-line p-3">
          <div className="font-mono text-[28px] leading-none">{pct(data.tapped, data.sawPaywall)}</div>
          <div className="mt-1 text-[12.5px] text-muted">of people at the paywall tapped Unlock ({data.tapped} of {data.sawPaywall}); sign-ups only: {pct(data.signupsTapped, data.signupsPaywall)}</div>
        </div>
        {/* Completed checkouts (Stripe's webhook), not taps: money taken, and free trials started. */}
        <div className="col-span-2 border border-line p-3 sm:col-span-1">
          <div className="font-mono text-[28px] leading-none">{pct(data.signupsPaid, data.signups)}</div>
          <div className="mt-1 text-[12.5px] text-muted">of sign-ups paid ({data.signupsPaid} of {data.signups}); started a trial: {pct(data.signupsTrials, data.signups)} ({data.signupsTrials}). Everyone: {data.paid} paid, {data.trials} trials</div>
        </div>
      </div>
      <div className="mt-4 text-[12.5px] font-semibold uppercase tracking-[0.12em] text-muted">Does more proof help?</div>
      <div className="mt-2 divide-y divide-line">
        {rows.map(([label, g]) => (
          <div key={label} className="flex items-baseline justify-between py-2 text-[14px]">
            <span>{label}</span>
            <span className="font-mono">
              {pct(g.tapped, g.people)} <span className="text-muted">({g.tapped} of {g.people})</span>
            </span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[12px] text-muted">People (one per browser) since {new Date(data.since).toLocaleDateString(undefined, { month: "short", day: "numeric" })}. Under ~20 people in a row, treat it as a hint, not a result.</p>
    </section>
  );
}

function PaywallHits({ data }: { data: NonNullable<Data["paywall"]> }) {
  const last = data.recent[0];
  const stale = data.stale;
  const when = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
  return (
    <section className={card} data-testid="paywall-hits">
      <div className="flex items-baseline justify-between gap-3">
        <div className="label">Paywall hits</div>
        <div className={`text-[13px] ${stale ? "text-coral" : "text-sage"}`}>Last: {last ? ago(last.at) : "none in 90 days"}</div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="border border-line p-3">
          <div className="font-mono text-[28px] leading-none">{data.last24h.people}</div>
          <div className="mt-1 text-[12.5px] text-muted">
            {data.last24h.people === 1 ? "Person" : "People"} in the last 24 h, {data.last24h.tapped} tapped
          </div>
        </div>
        <div className="border border-line p-3">
          <div className="font-mono text-[28px] leading-none">{data.sinceUpdate.people}</div>
          <div className="mt-1 text-[12.5px] text-muted">
            {data.sinceUpdate.people === 1 ? "Person" : "People"} since the last update ({when(data.sinceUpdate.since)}), {data.sinceUpdate.tapped} tapped
          </div>
        </div>
      </div>
      {data.recent.length > 0 && (
        <ul className="mt-3 divide-y divide-line border-t border-line text-[13px]">
          {data.recent.slice(0, 8).map((h, i) => (
            <li key={h.visitId + h.at + i} className="flex items-baseline justify-between gap-3 py-2">
              <Link href={`/owner/visit/${h.visitId}`} className="min-w-0 hover:underline">
                <span className="font-mono text-muted">{when(h.at)}</span> {h.why}
                {h.reel ? `, reel ${h.reel}` : ""}
                <span className="text-muted">
                  {" "}
                  · {[h.country, h.device].filter(Boolean).join(", ")}
                </span>
              </Link>
              <span className={`shrink-0 ${h.then.startsWith("Tapped") ? "text-thread" : "text-muted"}`}>{h.then}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
const scroll = "mt-3 overflow-y-auto rounded-[14px] border border-line bg-paper/40";

/** 3m 12s / 45s / 1h 4m. */
const stay = (ms: number) => {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
};

const EVENT_LABELS: Record<string, string> = {
  starter_topic: "Tapped a starter topic",
  push_enabled: "Turned on notifications",
  push_denied: "Said no to notifications",
  push_disabled: "Turned off notifications",
  push_card_dismissed: "Dismissed notifications card",
  push_popup_shown: "Saw the queue notifications pop-up",
  scroll_demo: "Scrolled the home animation",
  demo_click: "Tapped Watch a demo",
  cue_tap: "Tapped See how it works",
  game_daily_done: "Beat the daily game challenge",
  game_open: "Opened the Game from the menu",
  follow_tiktok: "Tapped Follow on a reel (to TikTok)",
  refresh_shown: "Saw daily refresh",
  refresh_answered: "Answered daily refresh",
  refresh_rewatch: "Rewatched from daily refresh",
  style_upsell_shown: "Saw reel style pop-up",
  style_upsell_tapped: "Tapped Upgrade to Plus (reel style)",
  plans_opened: "Opened all plans",
  plan_picked: "Picked a plan",
  unlock_bar_shown: "Saw unlock bar",
  unlock_bar_tapped: "Tapped unlock bar",
  open: "Open new",
  page: "Page",
  upload_started: "Upload started",
  upload_done: "Upload done",
  signup_shown: "Signup shown",
  signup_closed: "Signup closed",
  signup_done: "Account created",
  login_shown: "Login shown",
  login: "Logged in",
  auth_social: "Tapped Continue with",
  checkout_clicked: "Checkout",
  demo_gate: "Demo gate",
  watch_demo: "Watched demo",
  reel_viewed: "Reel",
  loading_shown: "Loading screen",
  loading_left: "Left loading",
  loading_done: "Reel arrived",
  game_start: "Game started",
  game_over: "Game over",
  share_opened: "Share opened",
  share_copied: "Copied share link",
  share_native: "Shared (phone menu)",
  share_app: "Shared to",
  share_prompt_shown: "Share nudge shown",
  share_prompt_tapped: "Share nudge tapped",
  keep_scrolling_shown: "Keep-scrolling card",
  keep_scrolling_signup: "Keep-scrolling: sign up",
  keep_scrolling_skip: "Keep-scrolling: skipped",
  idle: "Idle 60s",
  close: "Closed",
};
const eventTone = (name: string) =>
  name.startsWith("upload") ? "text-sage" : name.startsWith("share") ? "text-thread" : name === "checkout_clicked" ? "text-thread" : name === "signup_done" ? "text-sage" : name === "signup_closed" ? "text-coral" : "text-ink/80";

/** IP in monospace with its country code. */
function IpTag({ ip, country }: { ip: string | null; country: string | null }) {
  return (
    <span className="font-mono text-[12.5px]">
      {ip ?? "no IP"}
      {country && <span className="ml-1.5 border border-line px-1 text-[10.5px] text-muted">{country}</span>}
    </span>
  );
}

/** "jo***@gmail.com": enough to recognise, not enough to reach. */
const maskEmail = (e: string) => e.replace(/^(.{1,2})[^@]*(@.*)$/, "$1***$2");
const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;

/** One visit as plain text, step by step with the time into the visit. The email is masked and the IP left out. */
type Shareable = Pick<Visit, "at" | "duration" | "events"> & Partial<Pick<Visit, "id" | "email" | "country" | "device" | "referrer" | "returning" | "signedUp" | "checkout" | "owner">>;
/** The visit's own page (owner-only), to paste anywhere. */
const visitLink = (id: string) => `${typeof window === "undefined" ? "https://www.unspool.cc" : window.location.origin}/owner/visit/${id}`;
function visitText(v: Shareable) {
  const tags = [v.returning && "returning", v.signedUp && "signed up", v.checkout && "pressed checkout", v.owner && "owner"].filter(Boolean).join(", ");
  const head = [
    `Unspool visit, ${new Date(v.at).toLocaleString()}`,
    `${v.email ? maskEmail(v.email) : "Signed out"}${v.country ? `, ${v.country}` : ""}${v.device ? `, ${v.device}` : ""}`,
    `Stayed ${stay(v.duration)}${tags ? `, ${tags}` : ""}`,
    v.referrer ? `From ${v.referrer}` : "",
    v.id ? visitLink(v.id) : "",
  ].filter(Boolean);
  const steps = v.events.map((e, i) => `${String(i + 1).padStart(2, " ")}. ${clock(e.t)}  ${EVENT_LABELS[e.name] ?? e.name}${e.detail ? ` ${e.detail}` : ""}`);
  return [...head, "", ...steps].join("\n");
}

/** Copy the visit's link. */
function CopyVisitLink({ id }: { id: string }) {
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(visitLink(id));
          toast("Link copied");
        } catch {
          toast("Couldn't copy it");
        }
      }}
      className="rounded-full border border-line px-2.5 py-0.5 font-mono text-[11px] text-muted hover:border-thread hover:text-ink"
      aria-label="Copy a link to this visit"
      data-testid="copy-visit-link"
    >
      Link
    </button>
  );
}

/** One visit on its own page (/owner/visit/[id]): who, how long, and every step, with Share and Link. */
export function VisitDetail({ v }: { v: Visit }) {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 py-6" data-testid="visit-detail">
      <a href="/owner" className="text-[13px] text-muted hover:text-ink">
        ← Owner panel
      </a>
      <h1 className="mt-3 font-display text-[24px] text-ink" suppressHydrationWarning>
        Visit, {new Date(v.at).toLocaleString()}
      </h1>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted">
        <span className="font-mono text-ink">{v.email ? maskEmail(v.email) : "Signed out"}</span>
        <IpTag ip={v.ip} country={v.country} />
        {v.returning && <Badge tone="border-line text-muted">RETURNING</Badge>}
        {v.signedUp && <Badge tone="border-sage text-sage">SIGNED UP</Badge>}
        {v.paid && <Badge tone="border-sage text-sage">{v.paid === "trial" ? "TRIAL" : "PAID"}</Badge>}
        {v.checkout && <Badge tone="border-thread text-thread">CHECKOUT</Badge>}
        <span className="font-mono">Stayed {stay(v.duration)}</span>
        <span className="ml-auto flex gap-2">
          <ShareVisit v={v} />
          <CopyVisitLink id={v.id} />
        </span>
      </div>
      {v.device && <div className="mt-1 truncate font-mono text-[11px] text-muted" title={v.ua ?? undefined}>{v.device}</div>}
      {v.referrer && <div className="mt-1 truncate font-mono text-[11px] text-muted">from {v.referrer}</div>}
      <ol className="mt-4 space-y-1 rounded-[18px] bg-surface p-4 font-mono text-[13px]">
        {v.events.map((e, i) => (
          <li key={i} className="flex gap-3">
            <span className="w-6 shrink-0 text-right text-muted">{i + 1}.</span>
            <span className="w-12 shrink-0 text-muted">{clock(e.t)}</span>
            <span className="min-w-0 text-ink">
              {EVENT_LABELS[e.name] ?? e.name}
              {e.detail ? <span className="text-muted"> {e.detail}</span> : null}
            </span>
          </li>
        ))}
        {!v.events.length && <li className="text-muted">No steps recorded.</li>}
      </ol>
    </div>
  );
}

/** Share one visit: the phone's share menu where there is one, else copy it. */
function ShareVisit({ v }: { v: Shareable }) {
  const share = async () => {
    const text = visitText(v);
    try {
      if (navigator.share) return void (await navigator.share({ title: "Unspool visit", text }));
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast("Visit copied");
    } catch {
      toast("Couldn't copy it");
    }
  };
  return (
    <button type="button" onClick={share} className="rounded-full border border-line px-2.5 py-0.5 font-mono text-[11px] text-muted hover:border-thread hover:text-ink" aria-label="Share this visit" data-testid="share-visit">
      Share
    </button>
  );
}

/** `Open new → Page /pricing → Upload started → …`, repeated events folded together. */
function Trail({ events }: { events: TrailEvent[] }) {
  const folded: { e: TrailEvent; n: number }[] = [];
  for (const e of events) {
    const last = folded[folded.length - 1];
    if (last && last.e.name === e.name && last.e.detail === e.detail) last.n += 1;
    else folded.push({ e, n: 1 });
  }
  return (
    <div className="mt-1.5 text-[12.5px] leading-[1.6]">
      {folded.map(({ e, n }, i) => (
        <span key={i}>
          {i > 0 && <span className="text-muted"> → </span>}
          <span className={eventTone(e.name)}>
            {EVENT_LABELS[e.name] ?? e.name}
            {e.detail && <span className="font-mono text-[11.5px]"> {e.detail}</span>}
            {n > 1 && <span className="text-muted"> ×{n}</span>}
          </span>
        </span>
      ))}
    </div>
  );
}

/** POST an owner action; toasts the error and returns null when it fails. */
async function post<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<T | null> {
  const res = await fetch("/api/owner", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const b = await res.json().catch(() => ({}));
  // Signed out mid-session: back to the Face ID door.
  if (res.status === 403 && b.code === "locked") {
    window.location.replace("/owner/unlock");
    return null;
  }
  if (!res.ok) {
    toast(b.error ?? "That didn't work");
    return null;
  }
  return b as T;
}

const Badge = ({ children, tone }: { children: React.ReactNode; tone: string }) => (
  <span className={`border px-1.5 font-mono text-[10.5px] ${tone}`}>{children}</span>
);

/**
 * The owner panel: deployment checklist, what visitors did, accounts by address, where people stopped
 * before signing up, accounts (grant plans, delete), and recent documents with their real errors.
 */
/**
 * The owner's own local time (and Eastern, which the day charts and the ad schedule count days in), ticking each second.
 * Every time on this page is already shown in the browser's local zone; this says what that zone and "now" are.
 */
function LocalClock() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const t = window.setTimeout(tick, 0);
    const i = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(i);
    };
  }, []);
  if (now === null) return null;
  const d = new Date(now);
  const zone = new Intl.DateTimeFormat(undefined, { timeZoneName: "short" }).formatToParts(d).find((x) => x.type === "timeZoneName")?.value ?? "";
  const local = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", second: "2-digit" });
  const day = d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  const et = d.toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });
  const sameAsEt = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) === et;
  return (
    <p className="-mt-2 text-[13.5px] text-muted" data-testid="owner-clock" aria-live="off">
      <span className="font-semibold tabular-nums text-ink">{local}</span> {zone}, {day}
      {!sameAsEt && <span> · {et} ET</span>}
    </p>
  );
}

export function OwnerPanel() {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  // Desktop only: the whole panel on one screen as a terminal-style dashboard (remembered in this browser).
  const [terminal, setTerminal] = useState(false);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (window.localStorage.getItem("unspool_owner_terminal") === "1" && window.matchMedia("(min-width: 1024px)").matches) setTerminal(true);
    } catch {
      // storage blocked: start in the normal panel
    }
  }, []);
  const setTerminalMode = useCallback((on: boolean) => {
    setTerminal(on);
    try {
      window.localStorage.setItem("unspool_owner_terminal", on ? "1" : "0");
    } catch {
      // storage blocked: it just won't be remembered
    }
  }, []);

  const load = useCallback(async () => {
    const res = await fetch("/api/owner", { cache: "no-store" });
    const body = await res.json().catch(() => ({}));
    if (res.status === 403 && body.code === "locked") return window.location.replace("/owner/unlock");
    if (!res.ok) return setErr(body.error ?? "Couldn't load the panel");
    setErr(null);
    setData(body);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const act = async (body: Record<string, string>, done: string) => {
    setBusy(body.userId);
    const b = await post(body);
    setBusy(null);
    if (!b) return;
    toast(done);
    void load();
  };

  if (err) return <p className="p-10 text-coral">{err}</p>;
  if (!data) return <p className="p-10 text-muted">Loading the owner panel…</p>;
  const sharedIps = new Set(data.addresses.filter((r) => r.shared).map((r) => r.ip));
  const shown = data.accounts.filter((a) => a.email.toLowerCase().includes(filter.trim().toLowerCase()));
  if (terminal) return <TerminalView data={data} onExit={() => setTerminalMode(false)} onRefresh={load} />;

  return (
    <div className="mx-auto w-full max-w-[760px] space-y-5 px-5 py-10">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-3">
        <h1 className="font-display text-[34px] leading-none">Owner</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/owner/ops" className="btn-secondary whitespace-nowrap px-4 py-2 text-[14px]" data-testid="ops-link">
            Agents
          </Link>
          <Link href="/owner/schedule" className="btn-secondary whitespace-nowrap px-4 py-2 text-[14px]" data-testid="schedule-link">
            Ad schedule
          </Link>
          <Link href="/owner/retention" className="btn-secondary whitespace-nowrap px-4 py-2 text-[14px]" data-testid="retention-link">
            Retention
          </Link>
          <button type="button" onClick={() => setTerminalMode(true)} className="btn-secondary hidden whitespace-nowrap px-4 py-2 font-mono text-[14px] lg:inline-flex" data-testid="terminal-toggle">
            &gt;_ Terminal
          </button>
          <button type="button" onClick={() => void load()} className="btn-secondary whitespace-nowrap px-4 py-2 text-[14px]">
            Refresh
          </button>
        </div>
      </div>
      <LocalClock />

      {data.paywall && <PaywallHits data={data.paywall} />}
      {data.funnel && <PaywallFunnel data={data.funnel} />}

      <PremiumCard data={data} />

      <PurchasesCard />

      <ExperimentsTile />

      <SpeedCard />

      <AiCard />

      <section className={card}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {(
            [
              ["Accounts", data.stats.accounts],
              ["Paying", data.stats.paying],
              ["Comped", data.stats.comped],
              ["Documents", data.stats.documents],
              ["Reels made", data.stats.readyReels],
            ] as const
          ).map(([label, n]) => (
            <div key={label} className="rounded-[14px] border border-line p-3">
              <div className="font-mono text-[22px]">{n}</div>
              <div className="text-[12px] text-muted">{label}</div>
            </div>
          ))}
        </div>
      </section>

      <TestReels card={card} />

      <section className={card}>
        <h2 className="text-[16px] font-semibold">Deployment status</h2>
        <ul className="mt-3 space-y-2">
          {data.deployment.map((d) => (
            <li key={d.name} className="flex gap-3 text-[14px]">
              <span className={`w-8 shrink-0 font-mono text-[11px] leading-[20px] ${d.on ? "text-sage" : "text-coral"}`}>{d.on ? "ON" : "OFF"}</span>
              <span>
                {d.name}
                {!d.on && <span className="block text-[12.5px] text-muted">{d.hint}</span>}
              </span>
            </li>
          ))}
        </ul>
        <TestEmail />
        <TestText />
      </section>

      <OpenAccess on={data.openAccess} onChange={() => void load()} />
      <IpEmailLookup />
      <WhereTheyCameFrom accounts={data.accounts} />
      {data.starts && <HowTheyStart starts={data.starts} />}
      {data.daily && <VisitorsChart daily={data.daily} hourly={data.hourly ?? []} accounts={data.accounts} posts={data.social?.posts ?? []} uniques={data.uniques} />}
      <NewestArrivals accounts={data.accounts} visits={data.arrivals ?? []} />
      {data.devices && <WhatTheyUse devices={data.devices} />}
      {data.social?.videos && <VideosTable videos={data.social.videos} />}
      {data.social && <FromThePosts data={data.social} />}
      <WhatPeopleDid data={data.visits} build={data.build} coverage={data.coverage} />
      <BeforeTheySignedUp data={data.beforeSignup} />
      <AccountsByAddress rows={data.addresses} />
      <section className={card}>
        <div className="flex items-baseline justify-between">
          <h2 className="text-[16px] font-semibold">Accounts ({data.accounts.length})</h2>
        </div>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter by email" className="field mt-3 w-full px-3 py-2.5 text-[15px]" />
        <ul className="mt-3 max-h-[520px] divide-y divide-line overflow-y-auto">
          {shown.map((a, i) => (
            <li key={a.id} className="py-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="truncate font-mono text-[13.5px]">
                  <span className="text-muted">#{i + 1} </span>
                  {a.email}
                </span>
                {a.owner && <span className="border border-thread px-1.5 font-mono text-[10.5px] text-thread">OWNER</span>}
              </div>
              <div className="mt-1 text-[12.5px] text-muted">
                {a.provider === "google" ? "Google" : "Email"}, Joined {new Date(a.joined).toLocaleDateString()}, Last in {ago(a.lastIn)}, {a.documents} docs
              </div>
              <div className="mt-1 text-[12.5px] text-muted">Subscription: {a.owner ? "Owner (unlimited)" : a.subscription ?? "None"}</div>
              {a.cameFrom && (
                <div className="mt-1 text-[12.5px] text-muted" data-testid="account-came-from">
                  Came from: <span className="text-ink/85">{a.cameFrom.channel}</span>
                  {cameFromDetail(a.cameFrom) && <span>, {cameFromDetail(a.cameFrom)}</span>}
                </div>
              )}
              {a.ips.length > 0 && (
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
                  IPs
                  {a.ips.map((ip) => (
                    <span key={ip.ip} className={sharedIps.has(ip.ip) ? "text-coral" : "text-ink/85"}>
                      <IpTag {...ip} />
                    </span>
                  ))}
                </div>
              )}
              {!a.owner && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span className="text-[12px] text-muted">Plan</span>
                  {TIERS.map((t) => {
                    const on = (a.comp ?? "free") === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        disabled={busy === a.id}
                        onClick={() => void act({ action: "plan", userId: a.id, tier: t }, t === "free" ? "Back to Free" : `Gave ${t}`)}
                        className={`border px-3 py-1 text-[13px] capitalize ${on ? "border-sage text-sage" : "border-line hover:border-ink"}`}
                      >
                        {t}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={busy === a.id}
                    onClick={() => {
                      if (window.confirm(`Delete ${a.email}, their documents and reels? This can't be undone.`)) void act({ action: "delete", userId: a.id }, "Account deleted");
                    }}
                    className="ml-auto border border-coral px-3 py-1 text-[13px] text-coral"
                  >
                    Delete account
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-[16px] font-semibold">Recent documents</h2>
        <ul className="mt-3 max-h-[560px] divide-y divide-line overflow-y-auto">
          {data.documents.map((d) => (
            <li key={d.id} className="py-3">
              <div className="flex items-center justify-between gap-3 text-[14px]">
                <a href={`/s/${d.id}`} className="truncate font-medium hover:text-thread">
                  {d.file}
                </a>
                <span className={`shrink-0 font-mono text-[11.5px] ${d.status === "failed" ? "text-coral" : d.status === "ready" ? "text-sage" : "text-muted"}`}>
                  {d.status}, {d.ready}/{d.total ?? "?"}
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[12px] text-muted">
                {d.email}, {ago(d.at)}
              </div>
              {d.error && <pre className="mt-2 whitespace-pre-wrap break-words border border-coral/40 bg-coral/5 p-2 font-mono text-[11.5px] text-coral">{d.error}</pre>}
              {d.reels.length > 0 && (
                <details className="mt-2" data-testid="owner-doc-reels">
                  <summary className="cursor-pointer font-mono text-[12px] text-thread">Reels ({d.reels.length})</summary>
                  <ol className="mt-1.5 divide-y divide-line border-y border-line">
                    {d.reels.map((r) => (
                      <li key={r.id} className="py-1.5">
                        <div className="flex items-center gap-3 text-[13px]">
                          <span className="w-6 shrink-0 font-mono text-[11.5px] text-muted">{r.index}</span>
                          <a href={`/s/${d.id}?reel=${r.index}`} className="min-w-0 flex-1 truncate hover:text-thread">
                            {r.title}
                          </a>
                          <span className={`shrink-0 font-mono text-[11px] ${r.status === "failed" ? "text-coral" : r.status === "ready" ? "text-sage" : r.status === "generating" ? "text-thread" : "text-muted"}`}>
                            {r.status}
                            {r.attempts > 1 ? `, ${r.attempts} tries` : ""}, {ago(r.at)}
                          </span>
                        </div>
                        {r.error && r.status !== "ready" && <pre className="ml-9 mt-1 whitespace-pre-wrap break-words font-mono text-[11px] text-coral">{r.error.slice(0, 400)}</pre>}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </li>
          ))}
          {!data.documents.length && <li className="py-3 text-[14px] text-muted">No documents yet.</li>}
        </ul>
      </section>

      <TrialOutcomes />
      <Broadcast />
      <HowIpsAndEmailsAreUsed />
    </div>
  );
}

/** The evidence behind an account's source: the tag or site, the app, the first page and when. */
function cameFromDetail(c: CameFrom) {
  const parts = [...c.via];
  if (c.landing) parts.push(`landed on ${c.landing}`);
  if (c.firstSeen) parts.push(`first seen ${new Date(c.firstSeen).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`);
  return parts.join(", ");
}

const SOURCE_RANGES = [
  ["d1", "1 day", 1],
  ["d7", "7 days", 7],
  ["d30", "30 days", 30],
  ["all", "All", 0],
] as const;

/** Where sign-ups came from: accounts grouped by the first visit of the browser they signed up in (your own left out). */
function WhereTheyCameFrom({ accounts }: { accounts: Account[] }) {
  const [range, setRange] = useState<(typeof SOURCE_RANGES)[number][0]>("all");
  // When this card first rendered: the ranges count back from then.
  const [loadedAt] = useState(() => Date.now());
  const days = SOURCE_RANGES.find(([k]) => k === range)![2];
  const since = days ? loadedAt - days * 864e5 : 0;
  const list = accounts.filter((a) => !a.owner && !a.test && Date.parse(a.joined) >= since);
  const groups = new Map<string, Account[]>();
  for (const a of list) {
    const ch = a.cameFrom?.channel ?? "Not known";
    groups.set(ch, [...(groups.get(ch) ?? []), a]);
  }
  // Known sources biggest first, then "Direct" second (it's mostly the ads: links opened from apps that hide where they
  // came from), first if it beats every other source; "Not known" always last.
  const known = [...groups].filter(([ch]) => ch !== "Direct" && ch !== "Not known").sort((x, y) => y[1].length - x[1].length || x[0].localeCompare(y[0]));
  const direct = groups.get("Direct");
  if (direct) known.splice(known.length && known[0][1].length >= direct.length ? 1 : 0, 0, ["Direct", direct]);
  const unknown = groups.get("Not known");
  const rows: [string, Account[]][] = unknown ? [...known, ["Not known", unknown]] : known;
  const top = Math.max(1, ...rows.map(([, g]) => g.length));
  const pct = (n: number) => (list.length ? Math.round((n / list.length) * 100) : 0);
  return (
    <section className="mt-8" data-testid="where-they-came-from">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="font-display text-[20px]">Where sign-ups came from</h2>
        <div className="flex shrink-0 gap-1 rounded-full bg-surface p-1 text-[12px]">
          {SOURCE_RANGES.map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={range === k} onClick={() => setRange(k)} className={`whitespace-nowrap rounded-full px-3 py-1 ${range === k ? "bg-thread font-semibold text-paper" : "text-muted"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-[12.5px] text-muted">
        {list.length} {list.length === 1 ? "account" : "accounts"}, yours left out. Each is counted by the first visit of the browser it signed up in: a
        link&apos;s utm_source tag, else the site that sent it, else the app it was opened in. Tap a source to see its accounts.
      </p>
      <div className="mt-3 rounded-[18px] bg-surface p-4">
        {!rows.length && <p className="text-[13.5px] text-muted">No sign-ups in this range.</p>}
        <ul className="space-y-2">
          {rows.map(([ch, g]) => (
            <li key={ch}>
              <details>
                <summary className="flex cursor-pointer list-none items-center gap-3 text-[13.5px]">
                  <span className="w-[38%] min-w-0 truncate text-ink">{ch}</span>
                  <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/10">
                    <span className={`block h-full rounded-full ${ch === "Not known" ? "bg-muted/60" : "bg-thread"}`} style={{ width: `${(g.length / top) * 100}%` }} />
                  </span>
                  <span className="w-[72px] shrink-0 text-right font-mono text-[12.5px] text-ink">
                    {g.length} <span className="text-muted">({pct(g.length)}%)</span>
                  </span>
                </summary>
                <ul className="mt-1.5 space-y-1 border-l border-line pl-3">
                  {g.map((a) => (
                    <li key={a.id} className="text-[12px] text-muted">
                      <span className="font-mono text-ink/85">{a.email}</span>, joined {new Date(a.joined).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                      {a.cameFrom && cameFromDetail(a.cameFrom) && <span className="block">{cameFromDetail(a.cameFrom)}</span>}
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
        {groups.has("Not known") && (
          <p className="mt-3 text-[12px] text-muted">Not known: signed up before the visit log started (19 Oct), or in a browser we have no earlier visit from.</p>
        )}
        {groups.has("Direct") && (
          <p className="mt-1 text-[12px] text-muted">
            Direct: no tag, no referring site and no known app. Mostly the ads (links opened from apps that hide where they came from), plus typed addresses and bookmarks.
          </p>
        )}
      </div>
    </section>
  );
}

type Segment = "external" | "tiktok" | "instagram" | "youtube" | "google" | "adpage" | "all";
const SEGMENT_LABELS: [Segment, string][] = [["external", "Not me"], ["tiktok", "TikTok"], ["instagram", "Instagram"], ["youtube", "YouTube"], ["google", "Google"], ["adpage", "Ad page"], ["all", "All"]];

/** Files and photos vs typing a topic: how people start, and by how much one beats the other. */
function HowTheyStart({ starts }: { starts: { last90: StartCounts; last7: StartCounts } }) {
  const [range, setRange] = useState<"last7" | "last90">("last90");
  const c = starts[range];
  const uploads = c.file + c.photo;
  const typed = c.topic + c.paste;
  const total = uploads + typed;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const lead = uploads === typed ? "Even so far" : uploads > typed ? `Uploads lead: ${typed ? `${(uploads / typed).toFixed(1)}x` : "all"} as many as typed` : `Typing leads: ${uploads ? `${(typed / uploads).toFixed(1)}x` : "all"} as many as uploads`;
  const rows: [string, number, string][] = [
    ["Files (PDF, Word, slides)", c.file, "bg-thread"],
    ["Photos of a page", c.photo, "bg-[#72c7ff]"],
    ["Typed topics", c.topic, "bg-[#ffd166]"],
    ["Pasted notes", c.paste, "bg-[#e599f7]"],
  ];
  return (
    <section className="mt-8" data-testid="how-they-start">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-[20px]">How people start</h2>
        <div className="flex gap-1 rounded-full bg-surface p-1 text-[12px]">
          {(["last7", "last90"] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={range === k} onClick={() => setRange(k)} className={`rounded-full px-3 py-1 ${range === k ? "bg-thread font-semibold text-paper" : "text-muted"}`}>
              {k === "last7" ? "7 days" : "90 days"}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-[12.5px] text-muted">Every unspool started, your own visits left out. {total} in all.</p>
      <div className="mt-3 rounded-[18px] bg-surface p-4">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[15px] font-semibold text-ink">{lead}</span>
          <span className="font-mono text-[12.5px] text-muted">
            uploads {uploads} ({pct(uploads)}%) vs typed {typed} ({pct(typed)}%)
          </span>
        </div>
        <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-white/10">
          {rows.map(([label, n, color]) => (n ? <span key={label} className={color} style={{ width: `${pct(n)}%` }} title={`${label}: ${n}`} /> : null))}
        </div>
        <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px]">
          {rows.map(([label, n, color]) => (
            <li key={label} className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${color}`} />
              <span className="min-w-0 flex-1 truncate text-muted">{label}</span>
              <span className="font-mono text-ink">
                {n} <span className="text-muted">({pct(n)}%)</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export type DeviceCounts = { people: number; kinds: [string, number][]; systems: [string, number][]; browsers: [string, number][] };

/** Phones vs computers, which system and which browser (in-app browsers like TikTok's named), once per visitor. */
function WhatTheyUse({ devices }: { devices: { last90: DeviceCounts; last7: DeviceCounts; last1?: DeviceCounts } }) {
  const [range, setRange] = useState<"last1" | "last7" | "last90">("last90");
  const c = devices[range] ?? devices.last7;
  const pct = (n: number) => (c.people ? Math.round((n / c.people) * 100) : 0);
  const colors = ["bg-thread", "bg-[#72c7ff]", "bg-[#ffd166]", "bg-[#e599f7]", "bg-sage", "bg-coral", "bg-white/40", "bg-white/20"];
  const group = (title: string, rows: [string, number][]) => (
    <div className="rounded-[18px] bg-surface p-4">
      <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">{title}</div>
      <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-white/10">
        {rows.map(([label, n], i) => (n ? <span key={label} className={colors[i % colors.length]} style={{ width: `${pct(n)}%` }} title={`${label}: ${n}`} /> : null))}
      </div>
      <ul className="mt-3 space-y-1.5 text-[13px]">
        {rows.map(([label, n], i) => (
          <li key={label} className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${colors[i % colors.length]}`} />
            <span className="min-w-0 flex-1 truncate text-muted">{label}</span>
            <span className="font-mono text-ink">
              {n} <span className="text-muted">({pct(n)}%)</span>
            </span>
          </li>
        ))}
        {!rows.length && <li className="text-muted">No visits yet.</li>}
      </ul>
    </div>
  );
  return (
    <section className="mt-8" data-testid="what-they-use">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-[20px]">What people use</h2>
        <div className="flex gap-1 rounded-full bg-surface p-1 text-[12px]">
          {(devices.last1 ? (["last1", "last7", "last90"] as const) : (["last7", "last90"] as const)).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={range === k} onClick={() => setRange(k)} className={`rounded-full px-3 py-1 ${range === k ? "bg-thread font-semibold text-paper" : "text-muted"}`}>
              {k === "last1" ? "1 day" : k === "last7" ? "7 days" : "90 days"}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-[12.5px] text-muted">Each visitor counted once, on the device of their latest visit. Your own visits and bots left out. {c.people} people.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {group("Device", c.kinds)}
        {group("System", c.systems)}
        {group("Browser", c.browsers)}
      </div>
    </section>
  );
}

export type SocialPost = { platform: string; video: string; at: string; experiment: string | null; exact: number; likely: number; first2h: number; signups: number; checkouts: number; expected: number };
type VideoMetrics = { views?: number; likes?: number; comments?: number; shares?: number; saves?: number; follows?: number; avg_watch_s?: number };
export type VideoRow = {
  source: "autoposter" | "by hand";
  platform: string;
  video: string;
  hook: string | null;
  format: string | null;
  experiment: string | null;
  status: string;
  at: string;
  url: string | null;
  checkpoint: string | null;
  lag: boolean;
  metrics: VideoMetrics | null;
  score: number | null;
  visits: number | null;
  signups: number | null;
};
export type SocialData = {
  error: string | null;
  videos?: VideoRow[];
  posts: SocialPost[];
  platforms: { platform: string; posts: number; visits: number; attributed: number; signups: number; perQuietDay: number | null; how: Record<string, number> }[];
};
const PLATFORM_NAME: Record<string, string> = { tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube", facebook: "Facebook", linkedin: "LinkedIn", twitter: "X" };

/** Every video the autoposter scheduled or posted (and the earlier hand posts): when it went out and how it did. */
function VideosTable({ videos }: { videos: VideoRow[] }) {
  const [platform, setPlatform] = useState<string>("all");
  const [hand, setHand] = useState(false);
  const [all, setAll] = useState(false);
  const platforms = [...new Set(videos.map((v) => v.platform))];
  const list = videos.filter((v) => (platform === "all" || v.platform === platform) && (hand || v.source === "autoposter"));
  const shown = all ? list : list.slice(0, 25);
  const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const n = (x: number | undefined) => (typeof x === "number" ? x.toLocaleString("en-US") : "–");
  const statusTone = (s: string) => (s === "posted" ? "text-sage" : s === "upcoming" || s === "scheduled" || s === "due" ? "text-muted" : "text-coral");
  const posted = list.filter((v) => v.status === "posted");
  const sum = (k: keyof VideoMetrics) => posted.reduce((t, v) => t + (v.metrics?.[k] ?? 0), 0);
  return (
    <section className="mt-8" data-testid="videos-table">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[20px]">Videos and their stats</h2>
        <Link href="/owner/schedule" className="text-[13px] text-thread hover:underline">
          Full ad schedule →
        </Link>
      </div>
      <p className="mt-1 text-[12.5px] leading-snug text-muted">
        Every video the autoposter has scheduled or posted, newest first, with its latest numbers (from the 6 h, 24 h, 48 h or 7 day check). Score is against that account&apos;s
        own average at the same check (1.0 = average). TikTok and YouTube can take a day or two to update, so early zeros are marked. Visits are from the card below.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px]">
        <div className="flex gap-1 rounded-full bg-surface p-1">
          {["all", ...platforms].map((p) => (
            <button key={p} type="button" aria-pressed={platform === p} onClick={() => setPlatform(p)} className={`rounded-full px-3 py-1 ${platform === p ? "bg-thread font-semibold text-paper" : "text-muted"}`}>
              {p === "all" ? "All" : PLATFORM_NAME[p] ?? p}
            </button>
          ))}
        </div>
        <label className="ml-1 flex items-center gap-1.5 text-muted">
          <input type="checkbox" checked={hand} onChange={(e) => setHand(e.target.checked)} /> Include earlier hand posts
        </label>
        <span className="ml-auto font-mono text-muted">
          {posted.length} posted · {n(sum("views"))} views · {n(sum("likes"))} likes · {n(sum("comments"))} comments
        </span>
      </div>
      <div className="mt-3 overflow-x-auto rounded-[18px] bg-surface p-2">
        <table className="w-full min-w-[900px] text-left text-[13px]">
          <thead className="text-[11.5px] uppercase tracking-[0.08em] text-muted">
            <tr>
              <th className="px-2 py-1.5 font-medium">When</th>
              <th className="px-2 py-1.5 font-medium">Where</th>
              <th className="px-2 py-1.5 font-medium">Video</th>
              <th className="px-2 py-1.5 font-medium">Status</th>
              <th className="px-2 py-1.5 text-right font-medium">Views</th>
              <th className="px-2 py-1.5 text-right font-medium">Likes</th>
              <th className="px-2 py-1.5 text-right font-medium">Comm.</th>
              <th className="px-2 py-1.5 text-right font-medium">Shares</th>
              <th className="px-2 py-1.5 text-right font-medium">Saves</th>
              <th className="px-2 py-1.5 text-right font-medium">Avg watch</th>
              <th className="px-2 py-1.5 text-right font-medium">Score</th>
              <th className="px-2 py-1.5 text-right font-medium">Visits</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((v, i) => (
              <tr key={i} className="border-t border-line align-top">
                <td className="whitespace-nowrap px-2 py-1.5 font-mono text-[12px] text-muted">{when(v.at)}</td>
                <td className="px-2 py-1.5">{PLATFORM_NAME[v.platform] ?? v.platform}</td>
                <td className="max-w-[260px] px-2 py-1.5">
                  {v.url ? (
                    <a href={v.url} target="_blank" rel="noreferrer" className="text-ink underline-offset-2 hover:underline">
                      {v.video}
                    </a>
                  ) : (
                    <span className="text-ink">{v.video}</span>
                  )}
                  {v.hook && <div className="truncate text-[11.5px] text-muted" title={v.hook}>{v.hook}</div>}
                  <div className="text-[11px] text-muted">
                    {v.source === "by hand" ? "by hand" : [v.format, v.experiment ? `test: ${v.experiment}` : null].filter(Boolean).join(" · ")}
                  </div>
                </td>
                <td className={`px-2 py-1.5 text-[12px] ${statusTone(v.status)}`}>
                  {v.status}
                  {v.checkpoint && <div className="text-[11px] text-muted">{v.checkpoint === "lifetime" ? "lifetime" : `at ${v.checkpoint}`}{v.lag ? " · may lag" : ""}</div>}
                </td>
                <td className="px-2 py-1.5 text-right font-mono">{n(v.metrics?.views)}</td>
                <td className="px-2 py-1.5 text-right font-mono">{n(v.metrics?.likes)}</td>
                <td className="px-2 py-1.5 text-right font-mono">{n(v.metrics?.comments)}</td>
                <td className="px-2 py-1.5 text-right font-mono">{n(v.metrics?.shares)}</td>
                <td className="px-2 py-1.5 text-right font-mono">{n(v.metrics?.saves)}</td>
                <td className="px-2 py-1.5 text-right font-mono">{typeof v.metrics?.avg_watch_s === "number" ? `${v.metrics.avg_watch_s.toFixed(1)}s` : "–"}</td>
                <td className={`px-2 py-1.5 text-right font-mono ${v.score === null ? "text-muted" : v.score >= 1.5 ? "text-sage" : v.score < 0.6 ? "text-coral" : "text-ink"}`}>{v.score === null ? "–" : `${v.score.toFixed(2)}x`}</td>
                <td className="px-2 py-1.5 text-right font-mono">{v.visits ?? "–"}</td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={12} className="px-2 py-3 text-muted">
                  No videos yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {list.length > 25 && (
          <button type="button" onClick={() => setAll((x) => !x)} className="mt-1 px-2 py-1.5 text-[12.5px] text-thread">
            {all ? "Show fewer" : `Show all ${list.length}`}
          </button>
        )}
      </div>
    </section>
  );
}

/** Visitors from the social apps, put on the autoposter post that most likely sent them (by its release time). */
function FromThePosts({ data }: { data: SocialData }) {
  const [all, setAll] = useState(false);
  const shown = all ? data.posts : data.posts.slice(0, 15);
  const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return (
    <section className="mt-8" data-testid="from-the-posts">
      <h2 className="font-display text-[20px]">Visitors from the posts</h2>
      <p className="mt-1 text-[12.5px] leading-snug text-muted">
        Last 30 days, your own visits left out. A visit counts for a platform when it came through a tagged link, that site, or its in-app browser. It goes on the post whose
        link it used (exact), else the latest post on that platform in the 24 hours before (likely). &ldquo;Usual&rdquo; is what the platform brings in 24 hours with no post.
      </p>
      {data.error && <p className="mt-2 text-[13px] text-coral">{data.error}</p>}
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {data.platforms.map((p) => (
          <div key={p.platform} className="rounded-[18px] bg-surface p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-[14px] font-semibold text-ink">{PLATFORM_NAME[p.platform] ?? p.platform}</span>
              <span className="font-mono text-[12px] text-muted">{p.posts} posts</span>
            </div>
            <div className="mt-2 font-mono text-[13px] text-ink">
              {p.visits} visits · {p.signups} sign-ups
            </div>
            <div className="mt-1 text-[12px] text-muted">
              {p.attributed} within a day of a post · usual {p.perQuietDay ?? "–"}/day without one
            </div>
          </div>
        ))}
        {!data.platforms.length && <p className="text-[13px] text-muted">No posts or social visits yet.</p>}
      </div>
      {data.posts.length > 0 && (
        <div className="mt-3 overflow-x-auto rounded-[18px] bg-surface p-2">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead className="text-[11.5px] uppercase tracking-[0.08em] text-muted">
              <tr>
                <th className="px-2 py-1.5 font-medium">Posted</th>
                <th className="px-2 py-1.5 font-medium">Where</th>
                <th className="px-2 py-1.5 font-medium">Ad</th>
                <th className="px-2 py-1.5 text-right font-medium">Visits</th>
                <th className="px-2 py-1.5 text-right font-medium">First 2h</th>
                <th className="px-2 py-1.5 text-right font-medium">Usual</th>
                <th className="px-2 py-1.5 text-right font-medium">Sign-ups</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r, i) => {
                const visits = r.exact + r.likely;
                const lift = r.expected > 0 ? visits / r.expected : null;
                return (
                  <tr key={i} className="border-t border-line">
                    <td className="whitespace-nowrap px-2 py-1.5 font-mono text-[12px] text-muted">{when(r.at)}</td>
                    <td className="px-2 py-1.5">{PLATFORM_NAME[r.platform] ?? r.platform}</td>
                    <td className="max-w-[220px] truncate px-2 py-1.5 text-ink" title={r.video}>
                      {r.video}
                      {r.experiment && <span className="ml-1.5 text-[11px] text-thread">test: {r.experiment}</span>}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono">
                      <span className={lift !== null && lift >= 2 ? "text-sage" : "text-ink"}>{visits}</span>
                      {r.exact > 0 && <span className="text-muted"> ({r.exact} exact)</span>}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono">{r.first2h}</td>
                    <td className="px-2 py-1.5 text-right font-mono text-muted">{r.expected}</td>
                    <td className="px-2 py-1.5 text-right font-mono">{r.signups}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {data.posts.length > 15 && (
            <button type="button" onClick={() => setAll((v) => !v)} className="mt-1 px-2 py-1.5 text-[12.5px] text-thread">
              {all ? "Show fewer" : `Show all ${data.posts.length}`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));

/** A bar with a rounded top and a square foot on the baseline. */
const barPath = (x: number, y: number, w: number, h: number) => {
  if (h <= 0) return "";
  const r = Math.min(3, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
};

type Bucket = { key: string; label: string; visitors: number; signups: number; posts: string[] };

/**
 * Visitors and sign-ups over time, two charts on one time axis (never one chart with two scales): the last 24 hours by
 * hour, or 30 / 90 days by Eastern day. Bars or lines. Ticks under the axis mark when the autoposter posted.
 */
function VisitorsChart({ daily, hourly, accounts, posts, uniques }: { daily: { day: string; visitors: number }[]; hourly: { hour: string; visitors: number }[]; accounts: Account[]; posts: SocialPost[]; uniques?: Data["uniques"] }) {
  const [range, setRange] = useState<1 | 30 | 90>(30);
  const [mode, setMode] = useState<"bars" | "lines">("bars");
  const [hover, setHover] = useState<number | null>(null);
  // "Now", fixed when the panel opens (the panel reloads its data to move on).
  const [now] = useState(() => Date.now());
  const others = accounts.filter((a) => !a.owner && !a.test && a.joined);
  let rows: Bucket[];
  if (range === 1) {
    const hourKey = (t: number) => new Date(Math.floor(t / 3600e3) * 3600e3).toISOString();
    const byHour = new Map(hourly.map((h) => [h.hour, h.visitors]));
    rows = Array.from({ length: 24 }, (_, i) => {
      const key = hourKey(now - (23 - i) * 3600e3);
      const t = Date.parse(key);
      const inHour = (iso: string) => Date.parse(iso) >= t && Date.parse(iso) < t + 3600e3;
      return {
        key,
        label: new Date(t).toLocaleTimeString(undefined, { hour: "numeric" }),
        visitors: byHour.get(key) ?? 0,
        signups: others.filter((a) => inHour(a.joined)).length,
        posts: posts.filter((p) => inHour(p.at)).map((p) => PLATFORM_NAME[p.platform] ?? p.platform),
      };
    });
  } else {
    const visitors = new Map(daily.map((d) => [d.day, d.visitors]));
    const signups = new Map<string, number>();
    for (const a of others) signups.set(dayOf(a.joined), (signups.get(dayOf(a.joined)) ?? 0) + 1);
    const posted = new Map<string, string[]>();
    for (const p of posts) posted.set(dayOf(p.at), [...(posted.get(dayOf(p.at)) ?? []), PLATFORM_NAME[p.platform] ?? p.platform]);
    rows = Array.from({ length: range }, (_, i) => {
      const day = dayOf(new Date(now - (range - 1 - i) * 864e5).toISOString());
      return { key: day, label: new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" }), visitors: visitors.get(day) ?? 0, signups: signups.get(day) ?? 0, posts: posted.get(day) ?? [] };
    });
  }
  // The total counts each browser once over the whole range (a sum of the bars counted a returning one once per bar).
  const totV = uniques ? (range === 1 ? uniques.h24 : range === 30 ? uniques.d30 : uniques.d90) : rows.reduce((n, r) => n + r.visitors, 0);
  const totS = rows.reduce((n, r) => n + r.signups, 0);
  const W = 720, PADL = 34, PADR = 8, H1 = 120, H2 = 70, GAP = 26, TOP = 8;
  const plotW = W - PADL - PADR;
  const step = plotW / rows.length;
  const bw = Math.max(2, step - 2);
  const nice = (m: number) => (m <= 4 ? 4 : m <= 10 ? 10 : Math.ceil(m / 5) * 5);
  const maxV = nice(Math.max(...rows.map((r) => r.visitors), 1));
  const maxS = nice(Math.max(...rows.map((r) => r.signups), 1));
  const y2 = TOP + H1 + GAP;
  const total = y2 + H2 + 34;
  const tickEvery = range === 1 ? 6 : range === 30 ? 7 : 14;
  const cx = (i: number) => PADL + (i + 0.5) * step;
  const yV = (v: number) => TOP + H1 - (v / maxV) * H1;
  const yS = (v: number) => y2 + H2 - (v / maxS) * H2;
  const line = (ys: number[]) => ys.map((y, i) => `${i ? "L" : "M"}${cx(i).toFixed(1)},${y.toFixed(1)}`).join("");
  const area = (ys: number[], base: number) => `${line(ys)}L${cx(ys.length - 1).toFixed(1)},${base}L${cx(0).toFixed(1)},${base}Z`;
  const h = hover !== null ? rows[hover] : null;
  const unit = range === 1 ? "hour" : "day";
  const toggle = <T extends string | number,>(opts: readonly [T, string][], val: T, set: (v: T) => void) => (
    <div className="flex gap-1 rounded-full bg-surface p-1 text-[12px]">
      {opts.map(([k, l]) => (
        <button key={String(k)} type="button" role="tab" aria-selected={val === k} onClick={() => (set(k), setHover(null))} className={`rounded-full px-3 py-1 ${val === k ? "bg-thread font-semibold text-paper" : "text-muted"}`}>
          {l}
        </button>
      ))}
    </div>
  );
  return (
    <section className="mt-8" data-testid="visitors-chart">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-[20px]">Visitors and sign-ups</h2>
        <div className="flex flex-wrap gap-2">
          {toggle([[1, "1 day"], [30, "30 days"], [90, "90 days"]] as const, range, setRange)}
          {toggle([["bars", "Bars"], ["lines", "Lines"]] as const, mode, setMode)}
        </div>
      </div>
      <p className="mt-1 text-[12.5px] text-muted">
        {range === 1 ? "The last 24 hours, by hour (your time)." : "Per day, Eastern time."} Visitors: each browser once a {unit}, your own visits and bots left out. Sign-ups: new accounts,
        yours left out. Ticks under the axis mark when the autoposter posted. {totV} {uniques ? "different visitors" : "visitors"} and {totS} sign-ups {range === 1 ? "in 24 hours" : `in ${range} days`}.
      </p>
      <div className="relative mt-3 rounded-[18px] bg-surface p-3">
        <svg viewBox={`0 0 ${W} ${total}`} className="block w-full" role="img" aria-label={`Visitors and sign-ups per ${unit}`} onMouseLeave={() => setHover(null)}>
          {[0, 0.5, 1].map((f) => (
            <g key={`v${f}`}>
              <line x1={PADL} x2={W - PADR} y1={TOP + H1 - f * H1} y2={TOP + H1 - f * H1} stroke="currentColor" className="text-white/10" strokeWidth={1} />
              <text x={PADL - 6} y={TOP + H1 - f * H1 + 3.5} textAnchor="end" className="fill-[var(--muted)] font-mono text-[10px]">{Math.round(maxV * f)}</text>
            </g>
          ))}
          {[0, 1].map((f) => (
            <g key={`s${f}`}>
              <line x1={PADL} x2={W - PADR} y1={y2 + H2 - f * H2} y2={y2 + H2 - f * H2} stroke="currentColor" className="text-white/10" strokeWidth={1} />
              <text x={PADL - 6} y={y2 + H2 - f * H2 + 3.5} textAnchor="end" className="fill-[var(--muted)] font-mono text-[10px]">{Math.round(maxS * f)}</text>
            </g>
          ))}
          <text x={PADL} y={TOP + 2} className="fill-[var(--muted)] text-[10.5px]" dominantBaseline="hanging" dx={4}>Visitors</text>
          <text x={PADL} y={y2 + 2} className="fill-[var(--muted)] text-[10.5px]" dominantBaseline="hanging" dx={4}>Sign-ups</text>
          {mode === "lines" && (
            <g>
              <path d={area(rows.map((r) => yV(r.visitors)), TOP + H1)} fill="var(--thread)" opacity={0.12} />
              <path d={line(rows.map((r) => yV(r.visitors)))} fill="none" stroke="var(--thread)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              <path d={area(rows.map((r) => yS(r.signups)), y2 + H2)} fill="var(--sage)" opacity={0.12} />
              <path d={line(rows.map((r) => yS(r.signups)))} fill="none" stroke="var(--sage)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {hover !== null && (
                <g>
                  <line x1={cx(hover)} x2={cx(hover)} y1={TOP} y2={y2 + H2} stroke="var(--muted)" strokeWidth={1} strokeDasharray="3 3" />
                  <circle cx={cx(hover)} cy={yV(rows[hover].visitors)} r={4.5} fill="var(--thread)" stroke="var(--surface)" strokeWidth={2} />
                  <circle cx={cx(hover)} cy={yS(rows[hover].signups)} r={4.5} fill="var(--sage)" stroke="var(--surface)" strokeWidth={2} />
                </g>
              )}
            </g>
          )}
          {rows.map((r, i) => {
            const x = PADL + i * step + (step - bw) / 2;
            const hv = (r.visitors / maxV) * H1;
            const hs = (r.signups / maxS) * H2;
            const dim = hover !== null && hover !== i;
            return (
              <g key={r.key}>
                {mode === "bars" && (
                  <g opacity={dim ? 0.45 : 1}>
                    <path d={barPath(x, TOP + H1 - hv, bw, hv)} fill="var(--thread)" />
                    <path d={barPath(x, y2 + H2 - hs, bw, hs)} fill="var(--sage)" />
                  </g>
                )}
                {r.posts.length > 0 && <rect x={x} y={y2 + H2 + 5} width={bw} height={3} rx={1.5} fill="var(--ink)" opacity={0.7} />}
                {i % tickEvery === (rows.length - 1) % tickEvery && (
                  <text x={x + bw / 2} y={y2 + H2 + 22} textAnchor="middle" className="fill-[var(--muted)] text-[10px]">{r.label}</text>
                )}
                <rect x={PADL + i * step} y={0} width={step} height={y2 + H2 + 10} fill="transparent" onMouseEnter={() => setHover(i)} onTouchStart={() => setHover(i)} />
              </g>
            );
          })}
        </svg>
        {h && hover !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-[150px] rounded-[12px] border border-line bg-paper px-3 py-2 text-[12px] shadow-[0_8px_24px_rgba(0,0,0,.4)]"
            style={{ left: `clamp(8px, calc(${(cx(hover) / W) * 100}% - 75px), calc(100% - 170px))` }}
          >
            <div className="font-semibold text-ink">{h.label}</div>
            <div className="mt-1 flex items-center gap-2 text-muted"><span className="h-2 w-2 rounded-full bg-thread" />Visitors <span className="ml-auto font-mono text-ink">{h.visitors}</span></div>
            <div className="flex items-center gap-2 text-muted"><span className="h-2 w-2 rounded-full bg-sage" />Sign-ups <span className="ml-auto font-mono text-ink">{h.signups}</span></div>
            {h.posts.length > 0 && <div className="mt-1 text-muted">Posted: {h.posts.join(", ")}</div>}
          </div>
        )}
      </div>
      <details className="mt-2 text-[12.5px] text-muted">
        <summary className="cursor-pointer">Show as a table</summary>
        <table className="mt-2 w-full max-w-[420px] text-left">
          <thead><tr><th className="py-1 font-medium">{range === 1 ? "Hour" : "Day"}</th><th className="py-1 text-right font-medium">Visitors</th><th className="py-1 text-right font-medium">Sign-ups</th><th className="py-1 pl-3 font-medium">Posts</th></tr></thead>
          <tbody>
            {[...rows].reverse().map((r) => (
              <tr key={r.key} className="border-t border-line"><td className="py-1">{r.label}</td><td className="py-1 text-right font-mono text-ink">{r.visitors}</td><td className="py-1 text-right font-mono text-ink">{r.signups}</td><td className="py-1 pl-3">{r.posts.length ? r.posts.length : ""}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

export type Arrival = { at: string; channel: string; detail: string | null; landing: string | null; signedUp?: boolean; device?: string | null; email?: string };

/** The newest sign-ups and visitors, each with where they came from (Direct, ChatGPT, TikTok, Google...). */
function NewestArrivals({ accounts, visits }: { accounts: Account[]; visits: Arrival[] }) {
  const [tab, setTab] = useState<"signups" | "visitors">("signups");
  const signups: Arrival[] = accounts
    .filter((a) => !a.owner && !a.test && a.joined)
    .sort((a, b) => b.joined.localeCompare(a.joined))
    .slice(0, 25)
    .map((a) => ({ at: a.joined, channel: a.cameFrom?.channel ?? "Not known", detail: a.cameFrom ? cameFromDetail(a.cameFrom) || null : null, landing: null, email: a.email }));
  const list = tab === "signups" ? signups : visits;
  const counts = new Map<string, number>();
  for (const a of list) counts.set(a.channel, (counts.get(a.channel) ?? 0) + 1);
  const tone = (c: string) =>
    c === "Direct" ? "border-line text-muted" : /chatgpt|perplexity|claude|gemini|copilot/i.test(c) ? "border-[#72c7ff] text-[#72c7ff]" : c === "Not known" ? "border-line text-muted/70" : "border-thread text-thread";
  const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return (
    <section className="mt-8" data-testid="newest-arrivals">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-[20px]">Newest, and where they came from</h2>
        <div className="flex gap-1 rounded-full bg-surface p-1 text-[12px]">
          {(["signups", "visitors"] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-full px-3 py-1 ${tab === k ? "bg-thread font-semibold text-paper" : "text-muted"}`}>
              {k === "signups" ? "Sign-ups" : "Visitors"}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-[12.5px] leading-snug text-muted">
        The newest {list.length} {tab === "signups" ? "accounts (from the first visit of the browser they signed up in)" : "visits"}, your own left out. Direct means no referring site,
        tagged link or app was seen: a typed address, a bookmark, or an app that hides where it sent people from.
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5 text-[12px]">
        {[...counts].sort((a, b) => b[1] - a[1]).map(([c, n]) => (
          <span key={c} className={`rounded-full border px-2.5 py-0.5 ${tone(c)}`}>
            {c} <span className="font-mono">{n}</span>
          </span>
        ))}
      </div>
      <ul className="mt-3 divide-y divide-line overflow-hidden rounded-[18px] bg-surface px-3">
        {list.map((a, i) => (
          <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2 text-[13px]">
            <span className="w-[140px] shrink-0 whitespace-nowrap font-mono text-[12px] text-muted">{when(a.at)}</span>
            <span className={`rounded-full border px-2 py-0.5 text-[12px] ${tone(a.channel)}`}>{a.channel}</span>
            {a.detail && <span className="truncate text-[12px] text-muted">{a.detail}</span>}
            {a.landing && <span className="truncate font-mono text-[11.5px] text-muted">{a.landing}</span>}
            {a.signedUp && <span className="text-[11.5px] text-sage">signed up</span>}
            {a.device && <span className="ml-auto text-[11.5px] text-muted">{a.device}</span>}
            {a.email && <span className="ml-auto truncate font-mono text-[11.5px] text-muted">{maskEmail(a.email)}</span>}
          </li>
        ))}
        {!list.length && <li className="py-3 text-[13px] text-muted">Nobody yet.</li>}
      </ul>
    </section>
  );
}

function WhatPeopleDid({ data: bySegment, build, coverage }: { data: Data["visits"]; build: string; coverage?: Data["coverage"] }) {
  const [seg, setSeg] = useState<Segment>("external");
  const data = bySegment[seg] ?? bySegment.all;
  return (
    <section className={card}>
      <h2 className="text-[16px] font-semibold">What people did</h2>
      <p className="mt-1 text-[12.5px] text-muted">
        {coverage?.capped ? `Since ${new Date(coverage.from).toLocaleDateString(undefined, { month: "short", day: "numeric" })} (the newest ${coverage.visits.toLocaleString()} visits).` : "Last 90 days."}{" "}
        {seg === "all" ? "Your own visits included (marked OWNER)." : "Your own visits and bots left out: signed in as you or a test account of yours, or the same browser or network as one that was."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter visits">
        {SEGMENT_LABELS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSeg(key)}
            aria-pressed={seg === key}
            className={`border px-3 py-1.5 text-[13px] ${seg === key ? "border-thread text-thread" : "border-line text-muted hover:text-ink"}`}
          >
            {label} <span className="font-mono text-[11.5px] opacity-70">{bySegment[key]?.stats.visits ?? 0}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {(
          [
            ["Visits", data.stats.visits],
            ["Saw the offer", data.stats.sawPricing],
            ["Pressed checkout", data.stats.pressedCheckout],
            ["% of them pressed", `${data.stats.pressedPct}%`],
            ["Signed up", data.stats.signedUp],
            ["Checkout completed", data.stats.completedCheckout],
          ] as const
        ).map(([label, n]) => (
          <div key={label} className="rounded-[14px] border border-line p-3">
            <div className="font-mono text-[22px]">{n}</div>
            <div className="text-[12px] text-muted">{label}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 font-mono text-[11.5px] text-muted">Build {build}</p>
      <ul className={`${scroll} max-h-[560px] divide-y divide-line`}>
        {data.recent.map((v) => (
          <li key={v.id} className="px-3 py-3">
            <div className="flex flex-wrap items-center gap-2">
              {v.email ? <span className="truncate font-mono text-[13px]">{v.email}</span> : null}
              <span className={v.email ? "text-muted" : ""}>
                <IpTag ip={v.ip} country={v.country} />
              </span>
              {v.owner && <Badge tone="border-thread text-thread">OWNER</Badge>}
              {v.returning && <Badge tone="border-line text-muted">RETURNING</Badge>}
              {v.signedUp && <Badge tone="border-sage text-sage">SIGNED UP</Badge>}
              {v.paid && <Badge tone="border-sage text-sage">{v.paid === "trial" ? "TRIAL" : "PAID"}</Badge>}
              {v.checkout && <Badge tone="border-thread text-thread">CHECKOUT</Badge>}
              <span className="ml-auto font-mono text-[11.5px] text-muted" title={new Date(v.at).toLocaleString()}>
                {stay(v.duration)}, {ago(v.at)}
              </span>
              <ShareVisit v={v} />
              <CopyVisitLink id={v.id} />
            </div>
            <Trail events={v.events} />
            {v.referrer && <div className="mt-1 truncate font-mono text-[11px] text-muted">from {v.referrer}</div>}
          </li>
        ))}
        {!data.recent.length && <li className="px-3 py-3 text-[14px] text-muted">No visits logged yet.</li>}
      </ul>
    </section>
  );
}

function AccountsByAddress({ rows }: { rows: Address[] }) {
  const shared = rows.filter((r) => r.shared).length;
  return (
    <section className={card}>
      <h2 className="text-[16px] font-semibold">Accounts by address</h2>
      <p className="mt-1 text-[12.5px] text-muted">
        Every IP seen, with the accounts that signed in from it.{" "}
        {shared ? <span className="text-coral">{shared} address{shared === 1 ? "" : "es"} with more than one account: possible free-plan farming.</span> : "No address has more than one account."}
      </p>
      <ul className={`${scroll} max-h-[420px] divide-y divide-line`}>
        {rows.map((r) => (
          <li key={r.ip} className="px-3 py-2.5">
            <div className="flex items-center gap-2">
              <IpTag ip={r.ip} country={r.country} />
              {r.shared && <Badge tone="border-coral text-coral">{r.emails.length} ACCOUNTS</Badge>}
              <span className="ml-auto font-mono text-[11.5px] text-muted">
                {r.visits} visit{r.visits === 1 ? "" : "s"}, {ago(r.lastSeen)}
              </span>
            </div>
            <div className={`mt-1 font-mono text-[12px] ${!r.emails.length ? "text-muted" : r.emails.length > 1 ? "text-thread" : "text-ink/85"}`}>
              {r.emails.length ? r.emails.join(", ") : "No account"}
            </div>
          </li>
        ))}
        {!rows.length && <li className="px-3 py-3 text-[14px] text-muted">No visits logged yet.</li>}
      </ul>
    </section>
  );
}

function BeforeTheySignedUp({ data }: { data: BeforeSignup }) {
  return (
    <section className={card}>
      <h2 className="text-[16px] font-semibold">Before they signed up</h2>
      <p className="mt-1 text-[12.5px] text-muted">{data.visits} visits that ended with nobody signed in.</p>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {(
          [
            ["Median stay (who stayed)", stay(data.medianStay)],
            ["Left at once", data.leftAtOnce],
            ["Longest", stay(data.longest)],
          ] as const
        ).map(([label, n]) => (
          <div key={label} className="rounded-[14px] border border-line p-3">
            <div className="font-mono text-[20px]">{n}</div>
            <div className="text-[12px] text-muted">{label}</div>
          </div>
        ))}
      </div>
      <h3 className="mt-4 text-[13px] font-semibold">Where they stopped</h3>
      <ul className={`${scroll} max-h-[420px] divide-y divide-line`}>
        {data.stops.map((s) => (
          <li key={s.key} className="px-3 py-2.5">
            <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
              <span>{s.label}</span>
              <span className={`font-mono text-[13px] ${!s.count ? "text-muted" : STOP_TONE[s.key] ?? "text-ink"}`}>{s.count}</span>
            </div>
            {s.leads.map((l) => (
              <div key={l.trail} className="mt-0.5 font-mono text-[11.5px] text-muted">
                {l.trail} <span className="text-ink/70">×{l.n}</span>
              </div>
            ))}
          </li>
        ))}
      </ul>
      <h3 className="mt-4 text-[13px] font-semibold">Each visit ({data.list.length})</h3>
      <ul className={`${scroll} max-h-[460px] divide-y divide-line`}>
        {data.list.map((v) => (
          <li key={v.id} className="px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <IpTag ip={v.ip} country={v.country} />
              <span className="ml-auto font-mono text-[11.5px] text-muted">
                {stay(v.duration)}, {new Date(v.at).toLocaleString()}
              </span>
              <ShareVisit v={v} />
            </div>
            <FoldedTrail events={v.events} />
          </li>
        ))}
        {!data.list.length && <li className="px-3 py-3 text-[14px] text-muted">No signed-out visits yet.</li>}
      </ul>
    </section>
  );
}

const STOP_TONE: Record<string, string> = {
  closed_signup: "text-thread",
  ignored_signup: "text-thread",
  uploaded_left: "text-coral",
  sat_still: "text-coral",
  looked_left: "text-muted",
};

/** "▸ Page /pricing…", opening to the full trail. */
function FoldedTrail({ events }: { events: TrailEvent[] }) {
  const [open, setOpen] = useState(false);
  const first = events.find((e) => e.name !== "open") ?? events[0];
  if (!first) return null;
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} className="mt-1 text-left text-[12.5px] text-muted hover:text-ink">
        {open ? "▾" : "▸"} {EVENT_LABELS[first.name] ?? first.name}
        {first.detail && <span className="font-mono text-[11.5px]"> {first.detail}</span>}
        {!open && events.length > 1 && "…"}
      </button>
      {open && <Trail events={events} />}
    </div>
  );
}

/** Deployment status: send one test email to check Resend works. */
type TestDoc = { id: string; name: string; status: string; total: number; made: number; making: boolean; allowed: number; createdAt: string };

/**
 * Owner test mode: upload a document that makes reel 1 only, then make one more reel at a time, to check reel
 * quality without generating (or paying for) whole documents.
 */
function TestReels({ card }: { card: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [docs, setDocs] = useState<TestDoc[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    const res = await fetch("/api/owner/test-reels", { cache: "no-store" }).catch(() => null);
    if (res?.ok) setDocs(((await res.json()) as { docs: TestDoc[] }).docs);
  }, []);
  useEffect(() => {
    let live = true;
    fetch("/api/owner/test-reels", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ docs: TestDoc[] }>) : null))
      .then((b) => live && b && setDocs(b.docs))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  // While a reel is being made, keep the list fresh.
  const making = docs?.some((d) => d.making || d.status !== "ready");
  useEffect(() => {
    if (!making) return;
    const id = window.setInterval(() => void load(), 6000);
    return () => window.clearInterval(id);
  }, [making, load]);

  return (
    <section className={card} data-testid="test-reels">
      <h2 className="text-[16px] font-semibold">Test reels, one at a time</h2>
      <p className="mt-1 text-[13px] text-muted">Upload a document to make only reel 1, then make the next reel when you&apos;re ready. Nothing is charged.</p>
      <input
        ref={input}
        type="file"
        accept={FILE_ACCEPT}
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setBusy("upload");
          const r = await startUpload(f, (id) => router.push(`/s/${id}`), { testOne: true });
          setBusy(null);
          if (r.error && r.error !== "Upload failed." && r.error !== "start failed") toast(r.error, 4000);
        }}
      />
      <button type="button" onClick={() => input.current?.click()} disabled={busy !== null} className="btn-primary mt-3 flex w-full items-center justify-center gap-2 py-3 text-[15px]">
        <span className="text-[20px] leading-none">+</span> {busy === "upload" ? "Uploading…" : "Upload a test document (reel 1 only)"}
      </button>
      {docs && docs.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center gap-3 py-2.5 text-[13.5px]">
              <a href={`/s/${d.id}`} className="min-w-0 flex-1 truncate hover:text-thread">
                {d.name}
                <span className="block text-[12px] text-muted">
                  {d.status !== "ready" && d.status !== "scripting" ? d.status : d.making ? `making reel ${d.allowed}…` : `${d.made} of ${d.total || "?"} made`}
                </span>
              </a>
              <button
                type="button"
                disabled={busy !== null || d.making || !d.total || d.allowed >= d.total}
                onClick={async () => {
                  setBusy(d.id);
                  const res = await fetch("/api/owner/test-reels", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ documentId: d.id }) }).catch(() => null);
                  const b = res ? ((await res.json().catch(() => ({}))) as { error?: string }) : null;
                  setBusy(null);
                  if (!res?.ok) toast(b?.error ?? "Couldn't start the next reel", 3500);
                  else toast("Making the next reel");
                  void load();
                }}
                className="btn-secondary shrink-0 px-3 py-1.5 text-[13px] disabled:opacity-50"
              >
                {busy === d.id ? "Starting…" : d.allowed >= d.total && d.total ? "All made" : "Make next reel"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TestEmail() {
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mt-4 flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const b = await post({ action: "test_email", to: to.trim() });
        setBusy(false);
        if (b) toast(`Test email sent to ${to.trim()}`);
      }}
    >
      <input value={to} onChange={(e) => setTo(e.target.value)} type="email" placeholder="Address to test, e.g. you@gmail.com" className="field min-w-0 flex-1 px-3 py-2 text-[14px]" />
      <button type="submit" disabled={busy || !to.trim()} className="btn-secondary shrink-0 px-4 py-2 text-[14px]">
        {busy ? "Sending…" : "Send test"}
      </button>
    </form>
  );
}

/** Send a test failure alert to the phone (Twilio text and/or the ntfy app), to check the setup. */
function TestText() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className="mt-3 text-[13px] text-muted underline underline-offset-4 hover:text-ink disabled:opacity-50"
      onClick={async () => {
        setBusy(true);
        const b = await post({ action: "test_text" });
        setBusy(false);
        if (b) toast("Test alert sent to your phone");
      }}
    >
      {busy ? "Sending…" : "Send a test alert to my phone"}
    </button>
  );
}

/** Take the walls down: lift the one-free-document limit for everyone. */
function OpenAccess({ on, onChange }: { on: boolean; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <section className={card}>
      <div className="flex items-center gap-2">
        <h2 className="text-[16px] font-semibold">Open access</h2>
        <Badge tone={on ? "border-thread text-thread" : "border-sage text-sage"}>{on ? "OPEN" : "NORMAL"}</Badge>
      </div>
      <p className="mt-2 text-[13.5px] leading-[1.55] text-ink/85">
        Normally every free account gets <b>1 document</b>, ever, and more needs a paid plan (Plus, Pro or Ultra). Open access takes that wall down: anyone signed in
        can unspool more documents and the &quot;used your free document&quot; banner is hidden. Accounts are still required, the daily upload caps and reel credits
        still apply, and nothing about what data is collected changes.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          if (!on && !window.confirm("Lift the 1-free-document limit for everyone? AI costs will rise with use.")) return;
          setBusy(true);
          const b = await post({ action: "open_access", on: !on });
          setBusy(false);
          if (b) {
            toast(on ? "Back to normal limits" : "Open access is on");
            onChange();
          }
        }}
        className={`mt-3 border px-4 py-2 text-[14px] ${on ? "border-sage text-sage" : "border-thread text-thread"}`}
      >
        {on ? "Put the walls back up" : "Take the walls down"}
      </button>
      <div className="mt-5 border-t border-line pt-4">
        <div className="text-[14px] font-semibold text-ink">Take down a share link</div>
        <p className="mt-1 text-[13px] text-muted">For a reported reel: paste its link (unspool.cc/r/...). It stops working straight away.</p>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            const link = window.prompt("Paste the share link to take down");
            if (!link?.trim()) return;
            setBusy(true);
            const b = (await post({ action: "revoke_share", slug: link.trim() })) as { revoked?: number } | null;
            setBusy(false);
            if (b) toast(b.revoked ? "Link taken down" : "That link was already off (or doesn't exist)");
          }}
          className="mt-2 border border-coral px-4 py-2 text-[14px] text-coral"
          data-testid="revoke-share"
        >
          Take down a link
        </button>
      </div>
    </section>
  );
}

/** Type an IP or an email (or part of one): who used that address, and where that person came from. */
function IpEmailLookup() {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Lookup | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (term: string) => {
    setQ(term);
    setBusy(true);
    const r = await fetch(`/api/owner?lookup=${encodeURIComponent(term.trim())}`, { cache: "no-store" });
    const b = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return toast(b.error ?? "Lookup failed");
    setRes(b);
  };
  const Pick = ({ v, className = "" }: { v: string; className?: string }) => (
    <button type="button" onClick={() => void run(v)} className={`font-mono text-[12.5px] underline-offset-2 hover:text-thread hover:underline ${className}`}>
      {v}
    </button>
  );
  return (
    <section className={card}>
      <h2 className="text-[16px] font-semibold">IP ↔ email lookup</h2>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) void run(q);
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="An IP or an email, or part of one" className="field min-w-0 flex-1 px-3 py-2 text-[14px]" />
        <button type="submit" disabled={busy || q.trim().length < 2} className="btn-secondary shrink-0 px-4 py-2 text-[14px]">
          {busy ? "Looking…" : "Look up"}
        </button>
      </form>
      {res && (
        <div className="mt-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[14px] border border-line p-3">
              <h3 className="label">IP → emails</h3>
              <ul className="mt-2 space-y-1.5">
                {res.ipToEmails.map((r) => (
                  <li key={r.ip}>
                    <Pick v={r.ip} />
                    {r.country && <span className="ml-1.5 border border-line px-1 font-mono text-[10.5px] text-muted">{r.country}</span>}
                    <div className="flex flex-wrap gap-x-3 pl-3">
                      {r.emails.length ? r.emails.map((e) => <Pick key={e} v={e} className={r.emails.length > 1 ? "text-thread" : "text-ink/85"} />) : <span className="text-[12.5px] text-muted">No account</span>}
                    </div>
                  </li>
                ))}
                {!res.ipToEmails.length && <li className="text-[12.5px] text-muted">No IP matches.</li>}
              </ul>
            </div>
            <div className="rounded-[14px] border border-line p-3">
              <h3 className="label">Email → IPs</h3>
              <ul className="mt-2 space-y-1.5">
                {res.emailToIps.map((r) => (
                  <li key={r.email}>
                    <Pick v={r.email} />
                    <div className="flex flex-wrap gap-x-3 pl-3">
                      {r.ips.map((ip) => (
                        <span key={ip.ip}>
                          <Pick v={ip.ip} className="text-ink/85" />
                          {ip.country && <span className="ml-1 text-[10.5px] text-muted">{ip.country}</span>}
                        </span>
                      ))}
                      {!r.ips.length && <span className="text-[12.5px] text-muted">No IP logged</span>}
                    </div>
                  </li>
                ))}
                {!res.emailToIps.length && <li className="text-[12.5px] text-muted">No email matches.</li>}
              </ul>
            </div>
          </div>
          <ul className={`${scroll} max-h-[420px] divide-y divide-line`}>
            {res.visits.map((v) => (
              <li key={v.id} className="px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {v.email && <span className="font-mono text-[12.5px]">{v.email}</span>}
                  {v.owner && <Badge tone="border-thread text-thread">OWNER</Badge>}
                  <span className="text-muted">
                    <IpTag ip={v.ip} country={v.country} />
                  </span>
                  <span className="ml-auto font-mono text-[11.5px] text-muted">
                    {stay(v.duration)}, {new Date(v.at).toLocaleString()}
                  </span>
                  <ShareVisit v={v} />
                </div>
                <Trail events={v.events} />
              </li>
            ))}
            {!res.visits.length && <li className="px-3 py-3 text-[14px] text-muted">No visits match &quot;{res.q}&quot;.</li>}
          </ul>
        </div>
      )}
    </section>
  );
}

const OUTCOME_LABELS: Record<string, [string, string]> = {
  trialing: ["On a trial", "text-thread"],
  active: ["Paying", "text-sage"],
  past_due: ["Payment failing", "text-coral"],
  canceled: ["Cancelled", "text-coral"],
  none: ["No subscription", "text-muted"],
};

/** Where trials and checkouts ended up, from the profiles Stripe keeps up to date. */
function TrialOutcomes() {
  const [data, setData] = useState<Outcomes | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <section className={card}>
      <div className="flex items-baseline justify-between">
        <h2 className="text-[16px] font-semibold">Trial outcomes</h2>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setData(await post<Outcomes>({ action: "outcomes" }));
            setBusy(false);
          }}
          className="btn-secondary px-4 py-1.5 text-[14px]"
        >
          {busy ? "Checking…" : "Check"}
        </button>
      </div>
      {data && (
        <>
          <p className="mt-2 text-[13.5px] text-ink/85">
            {data.checkout.pressed} account{data.checkout.pressed === 1 ? "" : "s"} pressed checkout in the last 90 days: <span className="text-sage">{data.checkout.paying} paying</span>,{" "}
            <span className="text-thread">{data.checkout.trialing} on a trial</span>, {data.checkout.pressed - data.checkout.paying - data.checkout.trialing} neither.
          </p>
          <ul className="mt-3 divide-y divide-line border border-line">
            {data.groups.map((g) => {
              const [label, tone] = OUTCOME_LABELS[g.key] ?? [g.key, "text-ink"];
              return (
                <li key={g.key} className="px-3 py-2.5">
                  <div className="flex items-baseline justify-between text-[13.5px]">
                    <span>
                      {label} <span className="font-mono text-[11px] text-muted">{g.key}</span>
                    </span>
                    <span className={`font-mono ${g.count ? tone : "text-muted"}`}>{g.count}</span>
                  </div>
                  {g.key === "none" && g.accounts.length > 0 && <div className="mt-0.5 text-[11.5px] text-muted">Used their trial, no subscription now:</div>}
                  {g.accounts.map((a) => (
                    <div key={a.email} className="mt-0.5 font-mono text-[11.5px] text-ink/80">
                      {a.email} <span className="text-muted">, {a.tier ?? "plus"}, {a.interval === "year" ? "yearly" : "weekly"}{a.comp ? `, comped ${a.comp}` : ""}</span>
                    </div>
                  ))}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

/** Email account holders: each message individually addressed, sent through Resend in batches of 100. */
function Broadcast() {
  const [aud, setAud] = useState<{ everyone: number; updates: number; configured: boolean } | null>(null);
  const [who, setWho] = useState<"updates" | "everyone">("updates");
  const [subject, setSubject] = useDraft("owner-email-subject");
  const [message, setMessage] = useDraft("owner-email-message");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const n = aud ? aud[who] : 0;
  return (
    <section className={card}>
      <div className="flex items-baseline justify-between">
        <h2 className="text-[16px] font-semibold">Broadcast</h2>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setAud(await post({ action: "audience" }));
            setBusy(false);
          }}
          className="btn-secondary px-4 py-1.5 text-[14px]"
        >
          Audience
        </button>
      </div>
      {aud && (
        <div className="mt-3 space-y-3">
          {!aud.configured && <p className="text-[13px] text-coral">RESEND_API_KEY isn&apos;t set: nothing can be sent yet.</p>}
          <div className="flex flex-wrap gap-2 text-[13px]">
            {(
              [
                ["updates", `Product update, opted in (${aud.updates})`],
                ["everyone", `Important notice, every account (${aud.everyone})`],
              ] as const
            ).map(([k, label]) => (
              <button key={k} type="button" onClick={() => setWho(k)} className={`border px-3 py-1 ${who === k ? "border-sage text-sage" : "border-line hover:border-ink"}`}>
                {label}
              </button>
            ))}
          </div>
          <p className="text-[12px] text-muted">
            Product news goes only to people who ticked the updates box at sign-up. Use &quot;every account&quot; only for service notices (terms, outages, changes to
            their account), as the privacy policy says.
          </p>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" maxLength={200} className="field w-full px-3 py-2 text-[14px]" />
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Message (plain text; blank lines make paragraphs)" rows={7} className="field w-full px-3 py-2 text-[14px]" />
          <p className="text-[12px] text-muted">Footer added: &quot;You&apos;re getting this because you have an Unspool account.&quot;</p>
          <div className="flex gap-2">
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Type SEND" className="field w-32 px-3 py-2 font-mono text-[14px]" />
            <button
              type="button"
              disabled={busy || confirm !== "SEND" || !subject.trim() || !message.trim() || !n}
              onClick={async () => {
                setBusy(true);
                const b = await post<{ sent: number; failed: number }>({ action: "broadcast", audience: who, subject, message, confirm });
                setBusy(false);
                if (!b) return;
                toast(b.failed ? `Sent to ${b.sent}, ${b.failed} failed` : `Sent to ${b.sent} people`);
                setConfirm("");
                // Sent: the saved draft goes (it's kept only so a closed tab doesn't lose it mid-writing).
                if (b.sent > 0) {
                  setSubject("");
                  setMessage("");
                }
              }}
              className="flex-1 border border-coral px-4 py-2 text-[14px] text-coral disabled:opacity-40"
            >
              {busy ? "Sending…" : `Send to ${n} ${n === 1 ? "person" : "people"}`}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/** Plain-English summary of what the code does with an IP address and an email address. */
function HowIpsAndEmailsAreUsed() {
  return (
    <section className={card}>
      <h2 className="text-[16px] font-semibold">How IPs and emails are used</h2>
      <div className="mt-3 grid gap-4 text-[13.5px] leading-[1.55] text-ink/85 sm:grid-cols-2">
        <div>
          <h3 className="label">An IP address</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-4">
            <li>
              <b>Free limits.</b> Each upload and retry is written to a ledger (usage_events) with a salted SHA-256 hash of the IP, never the raw IP. Free accounts are
              capped per account <i>or</i> per IP hash each day, so making new accounts on one connection doesn&apos;t reset the limit.
            </li>
            <li>
              <b>Free reels.</b> A document with no account is paid for under its IP hash (stored on the document), so the free reel allowance can&apos;t be farmed by
              clearing cookies.
            </li>
            <li>
              <b>This visit log.</b> The raw IP and approximate country (from Vercel) are kept with each visit for 90 days, then deleted by the nightly cleanup. It
              is what &quot;Accounts by address&quot; and the IP ↔ email lookup are built from, to spot one person running many free accounts.
            </li>
            <li>The hashed ledger is cleared after 3 days; anonymous documents are deleted after 7 days if never unlocked.</li>
          </ul>
        </div>
        <div>
          <h3 className="label">An email address</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-4">
            <li>
              <b>Logging in.</b> It is the account&apos;s identity in Supabase Auth (password, Google, or an email link).
            </li>
            <li>
              <b>Sign-up code.</b> New password accounts get a 6-digit code by email to confirm the address.
            </li>
            <li>
              <b>Receipts.</b> It is given to Stripe when the account first checks out, for receipts and the billing portal.
            </li>
            <li>
              <b>Owner check.</b> The server compares it to the owner list to open this panel and the test view.
            </li>
            <li>
              <b>Linking uploads.</b> On sign-in, documents uploaded in this browser before having an account (matched by the anonymous cookie, not the email)
              are moved into the account.
            </li>
            <li>It is shown here next to visits made while signed in, and can be looked up against the IPs it used.</li>
            <li>
              <b>Broadcasts.</b> From this panel, product updates go only to accounts that opted in at sign-up; service notices can go to every account. Each
              email is sent through Resend to one address at a time, never with other recipients visible.
            </li>
          </ul>
        </div>
      </div>
      <p className="mt-4 text-[12.5px] text-muted">Open access only lifts the 1-free-document limit; it doesn&apos;t change what is collected or how it is used.</p>
    </section>
  );
}

/** Premium users at the top of the panel: how many have paid, how many are on the free trial, and who, newest first. */
function PremiumCard({ data }: { data: Data }) {
  const ago = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");
  // The soonest payment still coming (trials' first charges included; cancelled ones won't be charged).
  const nextUp = data.premium.filter((p) => p.next?.at && !p.next.cancels).sort((a, b) => a.next!.at!.localeCompare(b.next!.at!))[0];
  return (
    <section className={card} data-testid="premium-card">
      <div className="label">Premium users</div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="border border-sage/50 p-4">
          <div className="font-mono text-[34px] leading-none text-sage">{data.stats.paid}</div>
          <div className="mt-1 text-[13px] text-muted">Paid</div>
        </div>
        <div className="border border-thread/50 p-4">
          <div className="font-mono text-[34px] leading-none text-thread">{data.stats.trialing}</div>
          <div className="mt-1 text-[13px] text-muted">On the free trial</div>
        </div>
      </div>
      {(data.stats.pastDue ?? 0) > 0 && (
        <div className="mt-2 text-[13px] text-coral" data-testid="premium-past-due">
          {data.stats.pastDue} payment{data.stats.pastDue === 1 ? "" : "s"} failing: Stripe is retrying the card (listed below as payment failed).
        </div>
      )}
      {!nextUp && data.premium.length > 0 && (
        <div className="mt-3 border border-coral/50 p-3 text-[13.5px]" data-testid="next-payment">
          <span className="text-coral">No payments coming.</span> <span className="text-muted">Everyone on a plan has cancelled; it ends when their paid time runs out.</span>
        </div>
      )}
      {nextUp?.next?.at && (
        <div className="mt-3 border border-line p-3" data-testid="next-payment">
          <div className="text-[12.5px] text-muted">Next payment due</div>
          <div className="mt-1 font-mono text-[20px] leading-tight">
            {ago(nextUp.next.at)} <span className="text-[14px] text-muted">({until(nextUp.next.at)})</span>
          </div>
          <div className="mt-0.5 text-[13px] text-muted">
            {money(nextUp.next.cents, nextUp.next.currency)} {nextUp.next.trial ? "first charge, when the trial ends" : "renewal"} · {nextUp.email}
          </div>
        </div>
      )}
      {data.premium.length === 0 ? (
        <p className="mt-3 text-[13.5px] text-muted">No one yet. When someone starts a trial or pays, they show up here.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line border-t border-line text-[13.5px]">
          {data.premium.slice(0, 25).map((p) => (
            <li key={p.email + p.since} className="py-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate">
                  {p.email} <span className="text-muted">, {p.tier}, {p.interval === "year" ? "yearly" : "weekly"}</span>
                </span>
                <span className={`shrink-0 ${p.status === "trialing" ? "text-thread" : p.status === "past_due" ? "text-coral" : "text-sage"}`}>
                  {p.status === "trialing" ? "trial" : p.status === "past_due" ? "payment failed" : "paid"}, {ago(p.since)}
                </span>
              </div>
              {p.next?.at && (
                <div className={`mt-0.5 text-[12.5px] ${p.next.cancels ? "text-coral" : "text-muted"}`}>
                  {p.next.cancels
                    ? `Cancelled${cancelledAfter(p.next) ? ` ${cancelledAfter(p.next)} after signing up (${ago(p.next.canceledAt ?? null)})` : ""}: ends ${ago(p.next.at)}, no more charges`
                    : `${p.next.trial ? "Trial ends, first charge" : "Next payment"} ${money(p.next.cents, p.next.currency)} ${ago(p.next.at)} (${until(p.next.at)})`}
                </div>
              )}
              {p.next?.cancels && (
                <div className="mt-0.5 text-[12.5px] text-muted">Why: {p.next.why ?? "they skipped the question"}</div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type AiService = { id: string; name: string; role: string; state: "ok" | "bad_key" | "no_credit" | "error" | "off"; detail: string; quota?: { used: number; limit: number; unit: string; resetsAt: string | null }; links: { label: string; href: string }[] };
type AiStatus = { services: AiService[]; failed24h: number; rejected24h?: number; lastFailure: { at: string; reason: string; message: string } | null; checkedAt: string };

/** The AI services that make reels: does each key work, what's left (where the provider reports it), and direct links to top up. */
/**
 * Owner's call (Dec 13): how fast reel 1 is ready on real uploads, against the 7 s goal, over 1, 7 or 30 days: the
 * window against the one before (getting faster?), a chart by hour or day, each kind of upload, where the time goes,
 * the quick path against plan-first, and every upload. Uploads over 3 minutes (a late start, a stuck job) are listed
 * apart and left out of the averages. Read from the pipeline's own timings (api/owner/speed).
 */
function SpeedCard() {
  const [range, setRange] = useState<SpeedRange>(1);
  const { s, err, loading, load } = useSpeed(range);
  const [showAll, setShowAll] = useState(false);
  const tone = (ms: number | null, target: number) => (ms === null ? "text-muted" : ms <= target ? "text-sage" : ms <= target * 1.5 ? "text-thread" : "text-coral");
  const when = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", month: range === 30 ? "short" : undefined, day: range === 30 ? "numeric" : undefined, hour: "numeric", minute: "2-digit" });
  const win = range === 1 ? "24h" : `${range} days`;
  const trend = s && s.now.mean !== null && s.before.mean !== null ? s.now.mean - s.before.mean : null;
  const maxBar = s ? Math.max(s.target * 1.3, ...s.series.map((d) => d.mean ?? 0)) : 1;
  const maxStep = s ? Math.max(1, ...s.steps.map((x) => x.mean ?? 0)) : 1;
  const list = s ? (showAll ? s.recent : s.recent.slice(0, 12)) : [];
  return (
    <section className={card} data-testid="speed-card">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="label">Reel speed (upload to reel 1 playing)</div>
        <div className="flex items-center gap-2">
          <div className="flex overflow-hidden rounded-full border border-line text-[12.5px]" role="tablist" aria-label="Time window">
            {([1, 7, 30] as SpeedRange[]).map((r) => (
              <button key={r} type="button" role="tab" aria-selected={range === r} onClick={() => setRange(r)} className={`px-3 py-1 ${range === r ? "bg-thread font-semibold text-paper" : "text-muted hover:text-ink"}`}>
                {r === 1 ? "1D" : `${r}D`}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => void load()} disabled={loading} className="text-[13px] text-muted underline underline-offset-4 hover:text-ink disabled:opacity-50">
            {loading ? "Loading…" : "Refresh"}
          </button>
        </div>
      </div>
      {err && <p className="mt-3 text-[13.5px] text-coral">{err}</p>}
      {!s && !err && <p className="mt-3 text-[13.5px] text-muted">Reading the timings…</p>}
      {s && (
        <>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="border border-line p-3">
              <div className="text-[12.5px] text-muted">Average, {win}</div>
              <div className={`mt-1 font-mono text-[22px] ${tone(s.now.mean, s.target)}`}>{sec(s.now.mean)}</div>
              <div className="text-[12px] text-muted">
                {trend === null ? "nothing before to compare" : trend < 0 ? `▼ ${sec(-trend)} faster than the ${win} before` : trend > 0 ? `▲ ${sec(trend)} slower than the ${win} before` : `same as the ${win} before`}
              </div>
            </div>
            <div className="border border-line p-3">
              <div className="text-[12.5px] text-muted">Median · slowest 10%</div>
              <div className={`mt-1 font-mono text-[22px] ${tone(s.now.median, s.target)}`}>{sec(s.now.median)}</div>
              <div className="text-[12px] text-muted">
                p90 {sec(s.now.p90)} · {s.now.count} timed
              </div>
            </div>
            <div className="border border-line p-3">
              <div className="text-[12.5px] text-muted">Goal {sec(s.target)}</div>
              <div className={`mt-1 font-mono text-[22px] ${s.now.underTarget !== null && s.now.underTarget >= 0.5 ? "text-sage" : "text-thread"}`}>{speedPct(s.now.underTarget)}</div>
              <div className="text-[12px] text-muted">
                hit it · fastest {sec(s.now.fastest)} · slowest {sec(s.now.slowest)}
              </div>
            </div>
            <div className="border border-line p-3">
              <div className="text-[12.5px] text-muted">Last upload</div>
              <div className={`mt-1 font-mono text-[22px] ${tone(s.last?.ms ?? null, s.target)}`}>{s.last ? (s.last.ms !== null ? sec(s.last.ms) : s.last.state) : "–"}</div>
              <div className="text-[12px] text-muted">{s.last ? `${s.last.kind}, ${when(s.last.at)}` : "none yet"}</div>
            </div>
          </div>
          <p className="mt-2 text-[12px] text-muted" data-testid="speed-counts">
            {s.uploads} upload{s.uploads === 1 ? "" : "s"} in the last {win}: {s.now.count} timed
            {s.failed ? `, ${s.failed} failed` : ""}
            {s.noReel ? `, ${s.noReel} with no reel` : ""}
            {s.outliers.length ? `, ${s.outliers.length} left out as outliers (over ${Math.round(s.outlierMs / 60000)} min: ${s.outliers.map((o) => `${o.kind} ${sec(o.ms)}`).join(", ")})` : ""}.
          </p>

          {s.last && s.last.steps.length > 0 && (
            <div className="mt-4" data-testid="speed-last-steps">
              <div className="text-[12.5px] text-muted">Last upload, step by step{s.last.quick ? " (quick path: reel 1 written straight away)" : ""}</div>
              <ul className="mt-1.5 space-y-1 text-[13px]">
                {s.last.steps.map((st, i) => (
                  <li key={st.name + i} className="flex items-center gap-2">
                    <span className="w-[120px] shrink-0 text-muted">{st.name}</span>
                    <span className="h-2 rounded-full bg-thread" style={{ width: `${Math.max(2, Math.min(70, (st.ms / Math.max(1, ...s.last!.steps.map((x) => x.ms))) * 70))}%` }} aria-hidden />
                    <span className="shrink-0 font-mono">{sec(st.ms)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-4">
            <div className="text-[12.5px] text-muted">
              Average {range === 1 ? "each hour" : "each day"} (dashed line = {sec(s.target)} goal)
            </div>
            <div className="relative mt-2 h-[120px]">
              <div className="absolute inset-x-0 border-t border-dashed border-sage/70" style={{ bottom: `${(s.target / maxBar) * 100}%` }} aria-hidden />
              <div className="absolute inset-0 flex items-end gap-[2px]">
                {s.series.map((d) => (
                  <div key={d.start} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end" title={`${new Date(d.start).toLocaleString()} · ${d.count} uploads · avg ${sec(d.mean)} · median ${sec(d.median)}`}>
                    {range === 7 && <span className="font-mono text-[10px] text-muted">{d.mean === null ? "" : sec(d.mean)}</span>}
                    <div className={`w-full rounded-t-[3px] ${d.mean === null ? "" : d.mean <= s.target ? "bg-sage" : "bg-thread"}`} style={{ height: d.mean === null ? 0 : `${Math.min(100, (d.mean / maxBar) * 100)}%` }} />
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-1 flex justify-between text-[10.5px] text-muted">
              <span>{s.series[0] ? (range === 1 ? new Date(s.series[0].start).toLocaleTimeString(undefined, { hour: "numeric" }) : new Date(s.series[0].start).toLocaleDateString(undefined, { month: "short", day: "numeric" })) : ""}</span>
              <span>now</span>
            </div>
          </div>

          {s.kinds.length > 0 && (
            <div className="mt-4">
              <div className="text-[12.5px] text-muted">By kind of upload ({win})</div>
              <ul className="mt-1.5 divide-y divide-line border-t border-line text-[13px]">
                {s.kinds.map((k) => (
                  <li key={k.kind} className="flex flex-wrap items-baseline justify-between gap-x-3 py-1.5">
                    <span>
                      {k.kind} <span className="text-muted">({k.count}{k.failed ? `, ${k.failed} failed` : ""})</span>
                    </span>
                    <span className="font-mono text-[12.5px]">
                      <span className={tone(k.mean, s.target)}>avg {sec(k.mean)}</span> <span className="text-muted">· med {sec(k.median)} · p90 {sec(k.p90)} · {speedPct(k.underTarget)} ≤ goal</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {s.steps.length > 0 && (
            <div className="mt-4">
              <div className="text-[12.5px] text-muted">Where the time goes ({win}, average per step)</div>
              <ul className="mt-1.5 space-y-1 text-[13px]">
                {s.steps.map((st) => (
                  <li key={st.name} className="flex items-center gap-2">
                    <span className="w-[120px] shrink-0 text-muted">{st.name}</span>
                    <span className="h-2 rounded-full bg-thread" style={{ width: `${Math.max(2, ((st.mean ?? 0) / maxStep) * 60)}%` }} aria-hidden />
                    <span className="shrink-0 font-mono">{sec(st.mean)}</span>
                    <span className="shrink-0 text-[11.5px] text-muted">×{st.count}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[11.5px] text-muted">Some steps run at the same time, so they can add up to more than the total.</p>
            </div>
          )}

          {s.paths.length > 0 && (
            <div className="mt-4">
              <div className="text-[12.5px] text-muted">By path</div>
              <ul className="mt-1.5 divide-y divide-line border-t border-line text-[13px]">
                {s.paths.map((p) => (
                  <li key={p.path} className="flex flex-wrap items-baseline justify-between gap-x-3 py-1.5">
                    <span>
                      {p.path} <span className="text-muted">({p.count})</span>
                    </span>
                    <span className="font-mono text-[12.5px]">
                      <span className={tone(p.mean, s.target)}>avg {sec(p.mean)}</span> <span className="text-muted">· med {sec(p.median)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {s.recent.length > 0 && (
            <div className="mt-4">
              <div className="text-[12.5px] text-muted">Uploads ({win})</div>
              <ul className="mt-1.5 divide-y divide-line border-t border-line text-[13px]">
                {list.map((u, i) => (
                  <li key={u.at + i} className="flex items-baseline justify-between gap-3 py-1.5">
                    <span className="min-w-0 truncate">
                      {u.kind}
                      {u.pages && u.pages > 1 ? `, ${u.pages} pages` : ""}
                      {u.quick ? " · quick" : ""} <span className="text-muted">{when(u.at)}</span>
                    </span>
                    <span className={`shrink-0 font-mono ${u.outlier ? "text-muted line-through" : u.ms !== null ? tone(u.ms, s.target) : u.state === "failed" ? "text-coral" : "text-muted"}`}>{u.ms !== null ? sec(u.ms) : u.state}</span>
                  </li>
                ))}
              </ul>
              {s.recent.length > 12 && (
                <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-1 text-[12.5px] text-muted underline underline-offset-4 hover:text-ink">
                  {showAll ? "Show fewer" : `Show all ${s.recent.length}`}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function AiCard() {
  const [s, setS] = useState<AiStatus | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const check = useCallback(async () => {
    setChecking(true);
    const res = await fetch("/api/owner/ai", { cache: "no-store" }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setChecking(false);
    if (!res || !res.ok) return setErr(body.error ?? "Couldn't check the AI services");
    setErr(null);
    setS(body);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void check();
  }, [check]);
  const label = { ok: "WORKING", bad_key: "BAD KEY", no_credit: "OUT OF CREDIT", error: "CAN'T CHECK", off: "NOT SET" } as const;
  const tone = (st: AiService["state"]) => (st === "ok" ? "text-sage" : st === "error" ? "text-thread" : "text-coral");
  const broken = s?.services.filter((x) => x.state !== "ok") ?? [];
  return (
    <section className={card} data-testid="ai-card">
      <div className="flex items-baseline justify-between gap-3">
        <div className="label">AI services (reels)</div>
        <button type="button" onClick={() => void check()} disabled={checking} className="text-[13px] text-muted underline underline-offset-4 hover:text-ink disabled:opacity-50">
          {checking ? "Checking…" : "Check again"}
        </button>
      </div>
      {err && <p className="mt-3 text-[13.5px] text-coral">{err}</p>}
      {!s && !err && <p className="mt-3 text-[13.5px] text-muted">Checking the keys…</p>}
      {s && (
        <>
          {broken.length > 0 ? (
            <p className="mt-3 border border-coral/60 p-3 text-[14px] text-coral">
              Reels can&apos;t be made right now: {broken.map((b) => `${b.name} (${label[b.state].toLowerCase()})`).join(", ")}.
              {s.failed24h > 0 && ` ${s.failed24h} upload${s.failed24h === 1 ? "" : "s"} failed in the last 24 hours.`}
            </p>
          ) : (
            s.failed24h > 0 && <p className="mt-3 text-[13.5px] text-thread">{s.failed24h} upload{s.failed24h === 1 ? "" : "s"} failed in the last 24 hours. Last: {s.lastFailure?.message}</p>
          )}
          {/* Not faults: the person was told what to do instead (name a clearer topic, send a readable file) and got the credit back. */}
          {(s.rejected24h ?? 0) > 0 && (
            <p className="mt-2 text-[13px] text-muted" data-testid="ai-rejected">
              {s.rejected24h} upload{s.rejected24h === 1 ? " was" : "s were"} turned down in the last 24 hours (a typed topic too vague to research, or a file that couldn&apos;t be read). They were told what to do instead and got the credit back.
            </p>
          )}
          <ul className="mt-3 space-y-3">
            {s.services.map((x) => (
              <li key={x.id} className="border border-line p-3 text-[14px]">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">
                    {x.name} <span className="font-normal text-muted">, {x.role}</span>
                  </span>
                  <span className={`shrink-0 font-mono text-[11px] ${tone(x.state)}`}>{label[x.state]}</span>
                </div>
                <p className="mt-1 text-[13px] text-muted">{x.detail}</p>
                {x.quota && x.quota.limit > 0 && (
                  <div className="mt-2">
                    <div className="h-2 w-full bg-line">
                      <div className={`h-2 ${x.quota.used / x.quota.limit > 0.9 ? "bg-coral" : "bg-sage"}`} style={{ width: `${Math.min(100, (x.quota.used / x.quota.limit) * 100)}%` }} />
                    </div>
                    {x.quota.resetsAt && <p className="mt-1 text-[12px] text-muted">Resets {new Date(x.quota.resetsAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</p>}
                  </div>
                )}
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                  {x.links.map((l) => (
                    <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="text-[13px] text-thread underline underline-offset-4">
                      {l.label} ↗
                    </a>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] text-muted">
            After topping up or making a new key: set it in Vercel (Project → Settings → Environment Variables), redeploy, then press Check again. Checked {new Date(s.checkedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}.
          </p>
        </>
      )}
    </section>
  );
}
