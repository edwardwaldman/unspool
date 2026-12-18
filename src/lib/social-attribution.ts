import { parseDevice } from "./device";

// Did the autoposter's posts bring visitors? The posts come from the autoposter's own log (social/log.json in the
// public repo, read at request time so new posts show without a deploy). Each visit that came from a social app
// (a tagged link, the referring site, or the app's in-app browser) is put on the post that sent it:
//  - exact: the visit's link carried that post's code (utm_source=<platform>-<code>, set by the autoposter);
//  - likely: the latest post on the same platform in the 24 hours before the visit.
// Each post's visits are compared with the platform's usual rate in hours with no post in the last day.

export type SocialPlatform = "tiktok" | "instagram" | "youtube" | "facebook" | "linkedin" | "twitter";
type Visit = { started_at: string; referrer: string | null; landing: string | null; user_agent: string | null; signed_up: boolean; checkout: boolean };
type Metrics = { views?: number; likes?: number; comments?: number; shares?: number; saves?: number; follows?: number; avg_watch_s?: number; watch?: number; reach?: number };
type Checkpoint = { at?: string; metrics?: Metrics; score?: number | null; missed?: boolean; lag_suspected?: boolean };
type LogPost = {
  platform: string;
  video: string;
  status: string;
  scheduled_for?: string;
  posted_at?: string;
  ayrshare_id?: string;
  caption?: string;
  title?: string;
  hook_text?: string;
  url?: string;
  is_experiment?: boolean;
  variable_tested?: string;
  format?: string;
  checkpoints?: Record<string, Checkpoint>;
  stats48h?: Metrics;
  score?: number;
};
type HistoryPost = { platform: string; url?: string; created?: string; caption?: string; ad?: string; metrics?: Metrics };

/** Where the autoposter's log is read from: the branch its scheduled runs push to. */
const LOG_URL = process.env.SOCIAL_LOG_URL || "https://raw.githubusercontent.com/edwardwaldman/unspool/claude/modest-ptolemy-wumgm8/social/log.json";
const HOUR = 3600e3;
const WINDOW = 24 * HOUR;
const EARLY = 2 * HOUR;
const PLATFORMS: SocialPlatform[] = ["tiktok", "instagram", "youtube", "facebook", "linkedin", "twitter"];

/** A post's short code for tagged links: the first 8 characters of its Ayrshare id, lower-cased. */
export const postCode = (ayrshareId: string) => ayrshareId.slice(0, 8).toLowerCase();

type LogRead = { posts: LogPost[]; history: HistoryPost[]; error: string | null; updatedAt: string | null; checkedAt: string | null };

async function readPosts(): Promise<LogRead> {
  const none = { posts: [], history: [], updatedAt: null, checkedAt: null };
  try {
    const res = await fetch(LOG_URL, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (!res.ok) return { ...none, error: `The autoposter log couldn't be read (${res.status}).` };
    const log = (await res.json()) as { posts?: LogPost[]; history_posts?: HistoryPost[]; runs?: { at?: string; command?: string }[] };
    // When the autoposter last wrote the log, and when it last asked Ayrshare which posts went out (its `sync`).
    const runs = (Array.isArray(log.runs) ? log.runs : []).filter((r) => typeof r?.at === "string" && Number.isFinite(Date.parse(r.at)));
    const latest = (list: typeof runs) => list.reduce<string | null>((m, r) => (!m || r.at! > m ? r.at! : m), null);
    return {
      posts: Array.isArray(log.posts) ? log.posts : [],
      history: Array.isArray(log.history_posts) ? log.history_posts : [],
      error: null,
      updatedAt: latest(runs),
      checkedAt: latest(runs.filter((r) => r.command === "sync")),
    };
  } catch {
    return { ...none, error: "The autoposter log couldn't be read." };
  }
}

/** The platform a visit came from (and the post code, when its link carried one), or null for anything else. */
export function visitPlatform(v: Pick<Visit, "referrer" | "landing" | "user_agent">): { platform: SocialPlatform; code: string | null; how: string } | null {
  const utm = (v.landing ?? "").match(/[?&]utm_source=([a-z0-9_-]+)/i)?.[1]?.toLowerCase() ?? null;
  if (utm) {
    const [head, code] = utm.split("-", 2);
    const p = ({ tiktok: "tiktok", tt: "tiktok", instagram: "instagram", ig: "instagram", youtube: "youtube", yt: "youtube", facebook: "facebook", fb: "facebook", linkedin: "linkedin", li: "linkedin", x: "twitter", twitter: "twitter" } as Record<string, SocialPlatform>)[head];
    if (p) return { platform: p, code: code || null, how: "tagged link" };
  }
  const ref = (v.referrer ?? "").toLowerCase();
  const byRef: [RegExp, SocialPlatform][] = [
    [/tiktok|com\.zhiliaoapp|com\.ss\.android\.ugc/, "tiktok"],
    [/instagram/, "instagram"],
    [/youtube|youtu\.be/, "youtube"],
    [/facebook|fb\.com|fb\.me|messenger\.com/, "facebook"],
    [/linkedin|lnkd\.in/, "linkedin"],
    [/(^|\/\/|\.)(t\.co|x\.com|twitter\.com)/, "twitter"],
  ];
  for (const [re, p] of byRef) if (re.test(ref)) return { platform: p, code: null, how: "referring site" };
  const app = parseDevice(v.user_agent).browser;
  const byApp: Record<string, SocialPlatform> = { "TikTok app": "tiktok", "Instagram app": "instagram", "Facebook app": "facebook" };
  if (byApp[app]) return { platform: byApp[app], code: null, how: "in-app browser" };
  return null;
}

export type VideoRow = {
  source: "autoposter" | "by hand";
  platform: string;
  video: string;
  hook: string | null;
  format: string | null;
  experiment: string | null;
  /** upcoming (time still ahead), due (time passed, the log hasn't confirmed it went out yet), posted, error... */
  status: string;
  at: string;
  url: string | null;
  /** Which analytics check the numbers are from (6h, 24h, 48h, 7d), or "lifetime" for hand posts. */
  checkpoint: string | null;
  lag: boolean;
  metrics: Metrics | null;
  /** Against the account's own average at that check (1 = average). */
  score: number | null;
  visits: number | null;
  signups: number | null;
};

export type PostRow = {
  platform: string;
  video: string;
  at: string;
  experiment: string | null;
  exact: number;
  likely: number;
  first2h: number;
  signups: number;
  checkouts: number;
  /** Visits the platform usually brings in 24 hours with no post. */
  expected: number;
};

/**
 * opts.from: the oldest moment the visits passed in cover, when that is less than the 30 days (the owner panel reads at
 * most so many visits). The usual rate then counts quiet hours from there too, not over 30 days of which only the newest
 * part has visits, which made each post's lift look bigger than it was.
 */
export async function socialAttribution(visits: Visit[], opts: { from?: number } = {}) {
  const { posts: raw, history, error, updatedAt, checkedAt } = await readPosts();
  const now = Date.now();
  const since = Math.max(now - 30 * 24 * HOUR, Number.isFinite(opts.from) ? (opts.from as number) : 0);
  const posts = raw
    .map((p) => ({ ...p, t: Date.parse(p.posted_at ?? p.scheduled_for ?? "") }))
    .filter((p) => Number.isFinite(p.t) && p.t <= now && p.t >= since - WINDOW && !/fail|cancel|delet|error/i.test(p.status));
  const byPlatform = new Map<string, typeof posts>();
  for (const p of posts) byPlatform.set(p.platform, [...(byPlatform.get(p.platform) ?? []), p].sort((a, b) => a.t - b.t));

  const rows = new Map<(typeof posts)[number], PostRow>();
  const rowOf = (p: (typeof posts)[number]) => {
    let r = rows.get(p);
    if (!r) {
      r = { platform: p.platform, video: p.video, at: new Date(p.t).toISOString(), experiment: p.is_experiment ? p.variable_tested ?? "experiment" : null, exact: 0, likely: 0, first2h: 0, signups: 0, checkouts: 0, expected: 0 };
      rows.set(p, r);
    }
    return r;
  };

  // Per platform: visits from it in the last 30 days, and the hours with no post on it in the day before.
  const totals = new Map<SocialPlatform, { visits: number; signups: number; attributed: number; quietVisits: number; quietHours: number; how: Map<string, number> }>();
  const tot = (p: SocialPlatform) => {
    let t = totals.get(p);
    if (!t) totals.set(p, (t = { visits: 0, signups: 0, attributed: 0, quietVisits: 0, quietHours: 0, how: new Map() }));
    return t;
  };
  const recentPost = (platform: string, t: number) => {
    const list = byPlatform.get(platform) ?? [];
    for (let i = list.length - 1; i >= 0; i--) if (list[i].t <= t) return t - list[i].t <= WINDOW ? list[i] : null;
    return null;
  };

  for (const v of visits) {
    const t = Date.parse(v.started_at);
    if (!(t >= since)) continue;
    const src = visitPlatform(v);
    if (!src) continue;
    const tp = tot(src.platform);
    tp.visits += 1;
    tp.how.set(src.how, (tp.how.get(src.how) ?? 0) + 1);
    if (v.signed_up) tp.signups += 1;
    const exactPost = src.code ? posts.find((p) => p.platform === src.platform && p.ayrshare_id && postCode(p.ayrshare_id) === src.code) : undefined;
    const post = exactPost ?? recentPost(src.platform, t);
    if (!post) {
      tp.quietVisits += 1;
      continue;
    }
    const r = rowOf(post);
    tp.attributed += 1;
    if (exactPost) r.exact += 1;
    else r.likely += 1;
    if (t - post.t <= EARLY) r.first2h += 1;
    if (v.signed_up) r.signups += 1;
    if (v.checkout) r.checkouts += 1;
  }

  // Quiet hours per platform: hours in the last 30 days with no post on it in the 24 hours before.
  for (const p of PLATFORMS) {
    let quiet = 0;
    for (let h = since; h < now; h += HOUR) if (!recentPost(p, h)) quiet += 1;
    tot(p).quietHours = quiet;
  }
  for (const p of posts) {
    const r = rowOf(p);
    const t = totals.get(p.platform as SocialPlatform);
    r.expected = t && t.quietHours ? Math.round((t.quietVisits / t.quietHours) * 24 * 10) / 10 : 0;
  }

  // Every video: the autoposter's posts (upcoming, posted or failed; deleted ones left out) and the earlier hand posts,
  // newest first, each with its latest analytics checkpoint and the visits put on it above.
  const ORDER = ["7d", "48h", "24h", "6h"];
  const videos: VideoRow[] = [
    ...raw
      .filter((p) => !/delet|cancel/i.test(p.status))
      .map((p) => {
        const at = p.posted_at ?? p.scheduled_for ?? "";
        const name = ORDER.find((k) => p.checkpoints?.[k]?.metrics);
        const cp = name ? p.checkpoints![name] : null;
        const row = [...rows.entries()].find(([k]) => k.ayrshare_id && k.ayrshare_id === p.ayrshare_id && k.platform === p.platform)?.[1];
        return {
          source: "autoposter" as const,
          platform: p.platform,
          video: p.video,
          hook: p.hook_text || p.title || null,
          format: p.format ?? null,
          experiment: p.is_experiment ? p.variable_tested ?? "experiment" : null,
          // Ayrshare posts at the scheduled time, but the log only learns it went out (and its link) at the autoposter's next
          // sync, every few hours: a time already passed is "due", never "upcoming".
          status: /schedul|pending/i.test(p.status) ? (Date.parse(at) > now ? "upcoming" : "due") : p.status,
          at,
          url: p.url ?? null,
          checkpoint: name ?? null,
          lag: Boolean(cp?.lag_suspected),
          metrics: cp?.metrics ?? p.stats48h ?? null,
          score: typeof cp?.score === "number" ? cp.score : typeof p.score === "number" ? p.score : null,
          visits: row ? row.exact + row.likely : null,
          signups: row ? row.signups : null,
        };
      }),
    ...history.map((h) => ({
      source: "by hand" as const,
      platform: h.platform,
      video: h.ad ?? "(not matched to an ad)",
      hook: h.caption ? h.caption.slice(0, 80) : null,
      format: null,
      experiment: null,
      status: "posted",
      at: h.created ?? "",
      url: h.url ?? null,
      checkpoint: "lifetime",
      lag: false,
      metrics: h.metrics ?? null,
      score: null,
      visits: null,
      signups: null,
    })),
  ]
    .filter((v) => v.at)
    .sort((a, b) => b.at.localeCompare(a.at));

  return {
    error,
    logUrl: LOG_URL,
    updatedAt,
    checkedAt,
    videos,
    posts: [...rows.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 120),
    platforms: PLATFORMS.map((p) => {
      const t = tot(p);
      return {
        platform: p,
        posts: (byPlatform.get(p) ?? []).filter((x) => x.t >= since).length,
        visits: t.visits,
        attributed: t.attributed,
        signups: t.signups,
        perQuietDay: t.quietHours ? Math.round((t.quietVisits / t.quietHours) * 24 * 10) / 10 : null,
        how: Object.fromEntries(t.how),
      };
    }).filter((p) => p.posts || p.visits),
  };
}
