// Where an account came from, in words, for the owner panel. Built from what the account's profile keeps about the
// first visit of the browser it signed up in (see the signup_source migration): the referring site's origin, the
// landing path (with a utm_source tag, if the link had one), the app whose in-app browser it was, and when.

export type SignupRecord = {
  referrer: string | null;
  landing: string | null;
  app: string | null;
  firstSeen: string | null;
  /** The share link the account arrived through (profiles.referred_by_share). */
  sharedRef: string | null;
};

export type CameFrom = {
  /** What to group by: "ChatGPT", "TikTok", "Google search", "Shared reel", "Direct", "Not known"... */
  channel: string;
  /** The evidence, for the account row: "utm_source=chatgptcom", "www.google.com", "TikTok app". */
  via: string[];
  /** The page the first visit opened, as a path. */
  landing: string | null;
  firstSeen: string | null;
};

/** Site and app names, by host (a referrer origin's host, or an android-app:// package). Checked in order. */
const HOSTS: [RegExp, string][] = [
  [/(^|\.)(chatgpt\.com|chat\.openai\.com|openai\.com)$|^com\.openai\.chatgpt$/, "ChatGPT"],
  [/(^|\.)perplexity\.ai$|^ai\.perplexity\./, "Perplexity"],
  [/(^|\.)claude\.ai$|^com\.anthropic\./, "Claude"],
  [/^gemini\.google\.com$|^com\.google\.android\.apps\.bard$/, "Gemini"],
  [/(^|\.)copilot\.microsoft\.com$|^copilot\.com$|^com\.microsoft\.copilot$/, "Copilot"],
  [/(^|\.)tiktok\.com$|^com\.zhiliaoapp\.musically$|^com\.ss\.android\.ugc\./, "TikTok"],
  [/(^|\.)instagram\.com$|^com\.instagram\.android$/, "Instagram"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$|^com\.facebook\./, "Facebook"],
  [/(^|\.)(youtube\.com|youtu\.be)$|^com\.google\.android\.youtube$/, "YouTube"],
  [/(^|\.)snapchat\.com$|^com\.snapchat\.android$/, "Snapchat"],
  [/(^|\.)(t\.co|x\.com|twitter\.com)$|^com\.twitter\.android$/, "X (Twitter)"],
  [/(^|\.)reddit\.com$|^com\.reddit\.frontpage$/, "Reddit"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$|^com\.linkedin\.android$/, "LinkedIn"],
  [/(^|\.)pinterest\.[a-z.]+$|^com\.pinterest$/, "Pinterest"],
  [/(^|\.)(discord\.com|discord\.gg|discordapp\.com)$|^com\.discord$/, "Discord"],
  [/(^|\.)(whatsapp\.com|wa\.me)$|^com\.whatsapp$/, "WhatsApp"],
  [/(^|\.)(t\.me|telegram\.org)$|^org\.telegram\./, "Telegram"],
  [/^mail\.google\.com$|^com\.google\.android\.gm$|(^|\.)outlook\.(live|office|office365)\.com$|^mail\.yahoo\.com$|(^|\.)mail\.proton\.me$/, "Email link"],
  [/^com\.google\./, "Google app"],
  [/(^|\.)google\.[a-z.]+$/, "Google search"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)yahoo\.[a-z.]+$/, "Yahoo"],
  [/(^|\.)ecosia\.org$/, "Ecosia"],
  [/^search\.brave\.com$/, "Brave Search"],
  [/(^|\.)yandex\.[a-z.]+$/, "Yandex"],
];

/** Our own pages, sign-in and payment hops: never where someone came from. */
const INTERNAL = /(^|\.)(unspool\.cc|vercel\.app|stripe\.com|supabase\.co|localhost)$|^accounts\.google\.com$/;

/** utm_source values (the tracker keeps only a-z, 0-9, _ and -, so "chatgpt.com" arrives as "chatgptcom"). */
const UTM: [RegExp, string][] = [
  [/^(chatgpt|chatgptcom|openai|chatopenaicom)$/, "ChatGPT"],
  [/^(perplexity|perplexityai)$/, "Perplexity"],
  [/^(claude|claudeai)$/, "Claude"],
  [/^(gemini|geminigooglecom)$/, "Gemini"],
  [/^(copilot|copilotcom|copilotmicrosoftcom|bingchat)$/, "Copilot"],
  [/^(tiktok|tt|tiktokcom)$/, "TikTok"],
  [/^(instagram|ig|instagramcom)$/, "Instagram"],
  [/^(facebook|fb|facebookcom|meta)$/, "Facebook"],
  [/^(youtube|yt|youtubecom)$/, "YouTube"],
  [/^(snapchat|snap)$/, "Snapchat"],
  [/^(twitter|x|xcom|tco)$/, "X (Twitter)"],
  [/^(reddit|redditcom)$/, "Reddit"],
  [/^(linkedin|linkedincom)$/, "LinkedIn"],
  [/^(pinterest)$/, "Pinterest"],
  [/^(discord)$/, "Discord"],
  [/^(whatsapp)$/, "WhatsApp"],
  [/^(email|newsletter|mail|resend)$/, "Email link"],
  [/^(google|googlecom)$/, "Google"],
  [/^(bing|bingcom)$/, "Bing"],
];

const APPS: Record<string, string> = {
  tiktok: "TikTok",
  instagram: "Instagram",
  facebook: "Facebook",
  snapchat: "Snapchat",
  linkedin: "LinkedIn",
  pinterest: "Pinterest",
  x: "X (Twitter)",
  reddit: "Reddit",
  discord: "Discord",
  google_app: "Google app",
};

const named = (list: [RegExp, string][], s: string) => list.find(([re]) => re.test(s))?.[1] ?? null;

/** The referrer's host (or android-app package), lower-cased; null for none or our own site. */
function referrerHost(referrer: string | null): string | null {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
    return host && !INTERNAL.test(host) ? host : null;
  } catch {
    return null;
  }
}

/** The landing path without any origin (some early rows kept full URLs). */
function landingPath(landing: string | null): string | null {
  if (!landing) return null;
  const path = landing.replace(/^https?:\/\/[^/]+/i, "") || "/";
  return path.slice(0, 200);
}

export function cameFrom(r: SignupRecord): CameFrom {
  const landing = landingPath(r.landing);
  const path = landing?.split("?")[0] ?? "";
  const utm = landing?.match(/[?&]utm_source=([a-z0-9_-]+)/)?.[1] ?? null;
  const host = referrerHost(r.referrer);
  const app = r.app ? APPS[r.app] ?? null : null;
  const via = [utm ? `utm_source=${utm}` : null, host, app ? `${app} app` : null].filter((x): x is string => Boolean(x));
  // The utm tag is already in `via`, and no other query string is ever kept, so the page is shown as a path.
  const base = { via, landing: path || null, firstSeen: r.firstSeen };

  if (r.sharedRef || path.startsWith("/r/")) return { channel: "Shared reel", ...base };
  if (path.startsWith("/teams/join")) return { channel: "Team invite", ...base };
  if (utm) return { channel: named(UTM, utm) ?? `Campaign: ${utm}`, ...base };
  if (host) return { channel: named(HOSTS, host) ?? host, ...base };
  if (app) return { channel: app, ...base };
  if (!r.firstSeen) return { channel: "Not known", ...base };
  return { channel: "Direct", ...base };
}
