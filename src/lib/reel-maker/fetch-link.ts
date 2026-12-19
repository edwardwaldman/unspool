import "server-only";

// Downloads the video (with its sound) behind a pasted TikTok or Instagram link, for the before/after reel maker.
// TikTok: its own video page carries the file's address and the cookies the file server checks, so no third-party
// downloader is needed (SnapTik and SnapInsta hide their links behind a browser check). Instagram often wants a
// login; when it does, the maker says so and the file can be uploaded instead.

export class LinkError extends Error {}

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MAX_BYTES = 50 * 1024 * 1024; // the videos bucket's limit

export type LinkKind = "tiktok" | "instagram";

/** Which site a pasted link is on, or null. Only https links on the sites' own domains count. */
export function linkKind(raw: string): { kind: LinkKind; url: URL } | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase();
  const on = (d: string) => host === d || host.endsWith(`.${d}`);
  if (on("tiktok.com")) return { kind: "tiktok", url };
  if (on("instagram.com")) return { kind: "instagram", url };
  return null;
}

/** Cookies a response set, as one Cookie header (merged over `jar`). */
function addCookies(jar: Map<string, string>, res: Response) {
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const [pair] = c.split(";");
    const i = pair.indexOf("=");
    if (i > 0) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
  }
}
const cookieHeader = (jar: Map<string, string>) => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");

/** Follows redirects by hand, keeping cookies, and only ever to the same site. */
async function getPage(start: URL, site: string, jar: Map<string, string>, signal?: AbortSignal) {
  let url = start;
  for (let hop = 0; hop < 6; hop++) {
    const res = await fetch(url, {
      redirect: "manual",
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "en-US,en;q=0.9", ...(jar.size ? { Cookie: cookieHeader(jar) } : {}) },
      signal: signal ?? AbortSignal.timeout(20_000),
    });
    addCookies(jar, res);
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      const next = new URL(loc, url);
      const h = next.hostname.toLowerCase();
      if (next.protocol !== "https:" || !(h === site || h.endsWith(`.${site}`))) throw new LinkError("That link redirects off the site.");
      url = next;
      continue;
    }
    return { res, url, html: await res.text() };
  }
  throw new LinkError("That link redirects too many times.");
}

async function download(url: string, headers: Record<string, string>, signal?: AbortSignal): Promise<Buffer> {
  const res = await fetch(url, { headers: { "User-Agent": UA, ...headers }, signal: signal ?? AbortSignal.timeout(60_000) });
  if (!res.ok || !res.body) throw new LinkError(`The video file didn't download (${res.status}).`);
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > MAX_BYTES) throw new LinkError("That video is over 50 MB.");
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    total += chunk.length;
    if (total > MAX_BYTES) throw new LinkError("That video is over 50 MB.");
    chunks.push(Buffer.from(chunk));
  }
  const buf = Buffer.concat(chunks);
  if (buf.length < 10_000) throw new LinkError("The video file came back empty.");
  return buf;
}

/** A JSON value from a <script id="..."> tag. */
function scriptJson(html: string, id: string): unknown {
  const m = new RegExp(`<script[^>]*id="${id}"[^>]*>([\\s\\S]*?)</script>`).exec(html);
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
}

type Got = { mp4: Buffer; title: string | null; author: string | null; finalUrl: string };

async function tiktok(url: URL, signal?: AbortSignal): Promise<Got> {
  const jar = new Map<string, string>();
  const page = await getPage(url, "tiktok.com", jar, signal);
  if (!page.res.ok) throw new LinkError(`TikTok didn't open that link (${page.res.status}).`);
  const data = scriptJson(page.html, "__UNIVERSAL_DATA_FOR_REHYDRATION__") as {
    __DEFAULT_SCOPE__?: { "webapp.video-detail"?: { statusCode?: number; itemInfo?: { itemStruct?: TikTokItem } } };
  } | null;
  const detail = data?.__DEFAULT_SCOPE__?.["webapp.video-detail"];
  const item = detail?.itemInfo?.itemStruct;
  if (!item) {
    if (/\/photo\//.test(page.url.pathname)) throw new LinkError("That TikTok is a photo post, not a video.");
    throw new LinkError("TikTok didn't show that video here (it may be private, removed or age-restricted). Download it and upload the file instead.");
  }
  const v = item.video ?? {};
  // playAddr is the version without the watermark; the bitrate list holds the same in other qualities
  const candidates = [v.playAddr, ...(v.bitrateInfo ?? []).map((b) => b.PlayAddr?.UrlList?.[0]), v.downloadAddr].filter((u): u is string => typeof u === "string" && u.startsWith("https://"));
  let lastErr: unknown = null;
  for (const src of candidates) {
    try {
      const mp4 = await download(src, { Referer: "https://www.tiktok.com/", Cookie: cookieHeader(jar), Accept: "*/*", Range: "bytes=0-" }, signal);
      return { mp4, title: item.desc ?? null, author: item.author?.uniqueId ?? null, finalUrl: page.url.toString() };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof LinkError ? lastErr : new LinkError("TikTok wouldn't hand over the video file. Download it and upload the file instead.");
}

type TikTokItem = {
  desc?: string;
  author?: { uniqueId?: string };
  video?: { playAddr?: string; downloadAddr?: string; bitrateInfo?: { PlayAddr?: { UrlList?: string[] } }[] };
};

/** The post's shortcode from an Instagram reel or post link. */
export function instagramCode(url: URL): string | null {
  const m = /^\/(?:[^/]+\/)?(?:reel|reels|p|tv)\/([A-Za-z0-9_-]{5,})/.exec(url.pathname);
  return m ? m[1] : null;
}

async function instagram(url: URL, signal?: AbortSignal): Promise<Got> {
  const code = instagramCode(url);
  if (!code) throw new LinkError("That Instagram link isn't a reel or a post.");
  const jar = new Map<string, string>();
  const unescape = (s: string) => JSON.parse(`"${s}"`) as string;
  // 1. the embed page sometimes carries the file's address for public reels
  try {
    const embed = await getPage(new URL(`https://www.instagram.com/reel/${code}/embed/captioned/`), "instagram.com", jar, signal);
    const m = /"video_url":"((?:[^"\\]|\\.)+)"/.exec(embed.html) ?? /\\"video_url\\":\\"((?:[^"\\]|\\\\.)+?)\\"/.exec(embed.html);
    if (m) {
      const src = unescape(m[1].replace(/\\\\\//g, "/").replace(/\\\//g, "/"));
      if (src.startsWith("https://")) return { mp4: await download(src, { Referer: "https://www.instagram.com/" }, signal), title: null, author: null, finalUrl: `https://www.instagram.com/reel/${code}/` };
    }
  } catch (err) {
    if (err instanceof LinkError && /50 MB/.test(err.message)) throw err;
  }
  // 2. the web app's own post query (works for some public posts without a login)
  try {
    const page = await getPage(new URL(`https://www.instagram.com/reel/${code}/`), "instagram.com", jar, signal);
    const csrf = jar.get("csrftoken") ?? "";
    const body = new URLSearchParams({ variables: JSON.stringify({ shortcode: code }), doc_id: "8845758582119845" });
    const res = await fetch("https://www.instagram.com/graphql/query", {
      method: "POST",
      headers: {
        "User-Agent": UA,
        "Content-Type": "application/x-www-form-urlencoded",
        "X-IG-App-ID": "936619743392459",
        "X-CSRFToken": csrf,
        "X-Requested-With": "XMLHttpRequest",
        Referer: page.url.toString(),
        Cookie: cookieHeader(jar),
      },
      body,
      signal: signal ?? AbortSignal.timeout(20_000),
    });
    const json = (await res.json().catch(() => null)) as { data?: { xdt_shortcode_media?: { video_url?: string; is_video?: boolean; owner?: { username?: string } } } } | null;
    const media = json?.data?.xdt_shortcode_media;
    if (media && media.is_video === false) throw new LinkError("That Instagram post is a photo, not a video.");
    if (media?.video_url?.startsWith("https://")) {
      return { mp4: await download(media.video_url, { Referer: "https://www.instagram.com/" }, signal), title: null, author: media.owner?.username ?? null, finalUrl: `https://www.instagram.com/reel/${code}/` };
    }
  } catch (err) {
    if (err instanceof LinkError) throw err;
  }
  throw new LinkError("Instagram wants a login to hand over this reel. Save it to your phone (or use SnapInsta) and upload the file instead.");
}

/** The video behind a TikTok or Instagram link, with its sound. */
export async function fetchLinkVideo(raw: string, signal?: AbortSignal): Promise<Got & { kind: LinkKind }> {
  const link = linkKind(raw);
  if (!link) throw new LinkError("Paste a TikTok or Instagram link (https://…).");
  const got = link.kind === "tiktok" ? await tiktok(link.url, signal) : await instagram(link.url, signal);
  return { ...got, kind: link.kind };
}
