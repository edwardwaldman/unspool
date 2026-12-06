import "server-only";
import { promises as dns } from "node:dns";
import { adminClient } from "./supabase/admin";

// Temporary ("disposable") email addresses can't make an account. The database refuses them on every path that makes
// or changes an account (supabase/migrations/20261205200000_block_disposable_email.sql); this file keeps its list of
// temp-mail domains current and gives the sign-up page a clear answer before it tries, including for a brand-new temp
// domain that isn't on any list yet, spotted by the temp-mail server its mail goes to.

/**
 * The published temp-mail domain list, one domain per line (disposable-email-domains, CC0). Each entry needs proof
 * of a temp-inbox service and is checked against the Public Suffix List. The bigger mailchecker list was dropped: it
 * names real mailboxes (a university, Hushmail, Tuta's keemail.me, TOM, Lavabit), Firefox Relay and Proton Pass
 * aliases, and whole public suffixes (pp.ua, za.com, msk.ru, ddns.net...) that would refuse every address under them.
 */
const LISTS = ["https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/main/disposable_email_blocklist.conf"];

/** Fewer domains than this from the list means the download was cut short or wrong: nothing is removed on that run. */
const LIST_MIN = 1000;

/**
 * Never blocked, nor anything under them, even if a list names them. Permanent forwarding addresses people really use
 * (DuckDuckGo, SimpleLogin and its shared alias domains, Proton Pass, Firefox Relay, addy.io, 33mail: the mail reaches
 * their own inbox for good, unlike a temp inbox) and real mail servers (yandex.net handles Yandex Mail; ImprovMX and
 * Forward Email forward mail for people's own domains, so matching on the mail server would block all their customers).
 */
const NEVER_BLOCK = new Set([
  "duck.com", "simplelogin.com", "simplelogin.co", "slmail.me", "aleeas.com", "slmails.com", "8shield.net",
  "passmail.net", "passmail.com", "passinbox.com", "passfwd.com", "mozmail.com",
  "addy.io", "anonaddy.com", "anonaddy.me", "33mail.com",
  "yandex.net", "improvmx.com", "forwardemail.net",
  // Insurance against a bad list update: the big real inboxes, and Apple's Hide My Email relay (Sign in with Apple).
  "privaterelay.appleid.com", "icloud.com", "me.com", "mac.com", "gmail.com", "googlemail.com",
  "outlook.com", "hotmail.com", "live.com", "yahoo.com", "proton.me", "protonmail.com",
]);

/**
 * Public suffixes (registries and shared dynamic-DNS zones where anyone gets a subdomain). Never stored as such: the
 * database also refuses every domain under a stored one. Specific temp domains listed under them stay blocked.
 */
const PUBLIC_SUFFIXES = new Set([
  "nom.za", "zp.ua", "pp.ua", "msk.ru", "za.com", "kirt.er", "ddns.net", "hopto.org", "sytes.net", "3utilities.com", "ddnsfree.com",
  "dnsabr.com", "dns-cloud.net", "gleeze.com", "kozow.com", "dynu.net", "cloudns.asia", "cloudns.cc", "cloudns.cx", "f5.si",
]);

const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;

export type EmailProblem = "disposable" | "undeliverable";

export const EMAIL_PROBLEM_TEXT: Record<EmailProblem, string> = {
  disposable: "Temporary email addresses can't be used. Use your everyday email instead.",
  undeliverable: "That email address can't receive email. Check it for typos.",
};

/** A domain and the domains it sits under, without the bare top level (a.b.example.com → a.b.example.com, b.example.com, example.com). */
function withParents(domain: string) {
  const parts = domain.split(".");
  return parts.slice(0, -1).map((_, i) => parts.slice(i).join("."));
}

const neverBlocked = (domain: string) => withParents(domain).some((d) => NEVER_BLOCK.has(d));

async function blocked(domains: string[]): Promise<boolean> {
  const list = domains.filter((d) => DOMAIN.test(d) && !neverBlocked(d));
  if (!list.length) return false;
  const { data, error } = await adminClient().rpc("domains_blocked", { p_domains: list });
  if (error) console.error("[blocked-email] lookup failed", error);
  return data === true;
}

const within = <T>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(Object.assign(new Error("dns timeout"), { code: "ETIMEOUT" })), ms))]);

/** The domain has an address of its own (IPv4 or IPv6): true, false (none at all), or null when DNS didn't answer. */
async function hasAddress(domain: string): Promise<boolean | null> {
  const tries = await Promise.allSettled([within(dns.resolve4(domain), 3000), within(dns.resolve6(domain), 3000)]);
  if (tries.some((t) => t.status === "fulfilled" && t.value.length > 0)) return true;
  const gone = tries.every((t) => t.status === "fulfilled" || ["ENODATA", "ENOTFOUND"].includes((t.reason as { code?: string })?.code ?? ""));
  return gone ? false : null;
}

/**
 * Where this domain's mail goes: its mail servers, [] when it has none but takes mail on its own address (allowed by
 * the mail rules), "none" when it can't take mail at all (doesn't exist, or says so), null when DNS didn't answer.
 */
async function mailServers(domain: string): Promise<string[] | "none" | null> {
  try {
    const mx = await within(dns.resolveMx(domain), 3000);
    // A "null MX" (RFC 7505: a single record pointing at ".") is the domain saying it takes no mail.
    if (mx.length === 1 && !mx[0].exchange.replace(/\.$/, "")) return "none";
    const hosts = mx.map((m) => m.exchange.toLowerCase().replace(/\.$/, "")).filter(Boolean);
    if (hosts.length) return hosts;
    // No mail servers in the answer (a domain that's an alias of another, say): check its own address like below.
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "ENOTFOUND") return "none";
    if (code !== "ENODATA") return null;
  }
  // No mail servers listed: mail then goes to the domain's own address, if it has one.
  const own = await hasAddress(domain);
  return own === null ? null : own ? [] : "none";
}

/**
 * What's wrong with this address for an account, or null. A domain on the temp-mail lists, or one whose mail is handled
 * by a temp-mail service's server (they keep inventing domains, but share a few servers: that domain is then added to
 * the list, so the database refuses it too), is "disposable". A domain that can't receive mail is "undeliverable".
 * Anything DNS can't answer in time is let through: the database still refuses listed domains.
 */
export async function emailProblem(email: string, opts: { dns?: boolean } = {}): Promise<EmailProblem | null> {
  const domain = email.trim().toLowerCase().split("@").pop()?.replace(/\.$/, "") ?? "";
  if (!DOMAIN.test(domain) || neverBlocked(domain)) return null;
  if (await blocked([domain])) return "disposable";
  if (opts.dns === false) return null;
  const servers = await mailServers(domain);
  if (servers === "none") return "undeliverable";
  if (servers && servers.length && (await blocked(servers))) {
    const { error } = await adminClient().rpc("add_blocked_email_domains", { p_domains: [domain], p_source: "mx" });
    if (error) console.error("[blocked-email] couldn't add a domain caught by its mail server", error);
    else console.log("[blocked-email] blocked a new temp-mail domain by its mail server", domain);
    return "disposable";
  }
  return null;
}

let seeding: Promise<void> | null = null;
/** Load the list the first time it's empty (a fresh database); the daily cleanup keeps it current after that. */
export function seedBlockedEmailDomainsIfEmpty() {
  seeding ??= (async () => {
    const { data } = await adminClient().from("blocked_email_domains").select("domain").eq("source", "list").limit(1);
    if (data && data.length === 0) console.log("[blocked-email] list empty, loading it", await refreshBlockedEmailDomains());
  })().catch((err) => {
    console.error("[blocked-email] seeding the list failed", err);
    seeding = null;
  });
  return seeding;
}

/**
 * Bring the database's list in line with the published one: add new domains, and (after a complete download) remove
 * the ones the list has dropped as mistakes, plus anything under a never-blocked domain. Rows added by hand ('manual')
 * or caught by their mail server ('mx') are kept unless never-blocked. Returns what changed.
 */
export async function refreshBlockedEmailDomains(): Promise<{ fetched: number; added: number; removed: number }> {
  const domains = new Set<string>();
  let complete = true;
  for (const url of LISTS) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      for (const line of (await res.text()).split("\n")) {
        const d = line.trim().toLowerCase();
        if (d && !d.startsWith("#") && DOMAIN.test(d) && !neverBlocked(d) && !PUBLIC_SUFFIXES.has(d)) domains.add(d);
      }
    } catch (err) {
      complete = false;
      console.error("[blocked-email] couldn't fetch a list", url, err);
    }
  }
  const all = [...domains];
  let added = 0;
  for (let i = 0; i < all.length; i += 5000) {
    const { data, error } = await adminClient().rpc("add_blocked_email_domains", { p_domains: all.slice(i, i + 5000), p_source: "list" });
    if (error) throw error;
    added += typeof data === "number" ? data : 0;
  }
  // Only after a full download (a cut-short one would look like the list dropped thousands of domains).
  const keep = complete && all.length >= LIST_MIN ? all : null;
  const { data: removed, error } = await adminClient().rpc("prune_blocked_email_domains", { p_keep: keep, p_never: [...NEVER_BLOCK], p_exact: [...PUBLIC_SUFFIXES] });
  if (error) console.error("[blocked-email] pruning the list failed", error);
  return { fetched: all.length, added, removed: typeof removed === "number" ? removed : 0 };
}
