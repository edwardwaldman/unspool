import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { CARD_SIZE, cardTitle, FALLBACK_TITLE, parseScore, scoreWords, titleSize, type Score } from "@/components/engagement/card-text";
import { reelAccent } from "@/components/reel/accent";
import { siteUrl } from "@/lib/config";
import { claimRate } from "@/lib/rate";
import { DEMO_SHARE, SHARE_SLUG } from "@/lib/shares";
import { engagementSwitches } from "@/lib/streak-switches";
import { clientIpHash } from "@/lib/viewer";
import { getShare } from "../data";

// "Share what you learned" (switch share_card): a portrait image card in the link preview's style (the brand's flat
// dark green, the reel's accent bar, the wordmark) with the shared reel's title and the quiz score from ?r=&n=. Only
// for an active share link whose reel its owner can still play (the same check as the public page), and only what the
// public page already shows: the reel's own title, never the document's title or anything about the person.

const font = (f: string) => readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), "brand", "fonts", f));
const MARK = (accent: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="8" y="10" width="26" height="5" fill="#e9f0e4"/><rect x="8" y="49" width="26" height="5" fill="#e9f0e4"/><rect x="12" y="15" width="18" height="34" fill="${accent}"/><rect x="12" y="23" width="18" height="2" fill="#0f1d18"/><rect x="12" y="31" width="18" height="2" fill="#0f1d18"/><rect x="12" y="39" width="18" height="2" fill="#0f1d18"/><path d="M30 19H46V24" fill="none" stroke="${accent}" stroke-width="3"/><rect x="38" y="24" width="18" height="30" fill="#e9f0e4"/><path d="M44 32L52 39L44 46Z" fill="#0f1d18"/></svg>`,
  )}`;

const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request, ctx: RouteContext<"/r/[slug]/card">) {
  const { slug } = await ctx.params;
  if (!(await engagementSwitches()).share_card) return notFound();
  if (slug !== DEMO_SHARE && !SHARE_SLUG.test(slug)) return notFound();
  // Each render is a function run and image work: one network gets 30 cards in 10 minutes. The demo's card counts too,
  // as in the link preview: the CDN cache alone doesn't bound how often a card is drawn.
  if ((await claimRate(`card:${await clientIpHash()}`, 30, 600)) !== true) return new Response("Too many requests", { status: 429 });
  const share = await getShare(slug, false);
  if (!share) return notFound();

  const url = new URL(req.url);
  const score = parseScore(url.searchParams.get("r"), url.searchParams.get("n"));
  const accent = reelAccent(share.index);
  const link = `${siteUrl(url.origin).replace(/^https?:\/\//, "")}/r/${share.slug}`;
  const [unbounded, syne, instrument] = await Promise.all([font("Unbounded-700.ttf"), font("Syne-800.ttf"), font("InstrumentSans-500.ttf")]);
  const fonts = [
    { name: "Unbounded", data: unbounded, weight: 700 as const, style: "normal" as const },
    { name: "Syne", data: syne, weight: 800 as const, style: "normal" as const },
    { name: "Instrument", data: instrument, weight: 500 as const, style: "normal" as const },
  ];
  // Drawn to bytes before anything is sent, so a title the renderer can't draw falls back to the plain line instead
  // of a broken image (a render that fails mid-stream sends a 200 with no picture).
  const titles = [cardTitle(share.reel.title), FALLBACK_TITLE].filter((t, i, all): t is string => Boolean(t) && all.indexOf(t) === i);
  for (const title of titles) {
    try {
      const png = await new ImageResponse(<Card title={title} score={score} accent={accent} link={link} />, { ...CARD_SIZE, fonts }).arrayBuffer();
      return new Response(png, {
        headers: {
          "Content-Type": "image/png",
          // The same card for everyone with this link and score: let the CDN keep it for a while.
          "Cache-Control": "public, max-age=300, s-maxage=900",
          "Content-Disposition": `inline; filename="unspool-${share.slug}.png"`,
        },
      });
    } catch (err) {
      console.warn("[card] render failed, trying a plainer card:", (err as Error)?.message);
    }
  }
  return new Response("Couldn't draw the card", { status: 500, headers: { "Cache-Control": "no-store" } });
}

function Card({ title, score, accent, link }: { title: string; score: Score | null; accent: string; link: string }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#0f1d18", color: "#e9f0e4", fontFamily: "Instrument" }}>
      <div style={{ width: 22, height: "100%", background: accent }} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "72px 76px 72px 68px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          {/* Drawn into the PNG by the image renderer, not a page: next/image doesn't apply. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={MARK(accent)} width={72} height={72} alt="" />
          <div style={{ fontFamily: "Syne", fontSize: 52, letterSpacing: "-0.02em" }}>unspool</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ display: "flex", fontSize: 36, color: "#8ea595" }}>I just learned</div>
          <div style={{ display: "flex", fontFamily: "Unbounded", fontSize: titleSize(title), lineHeight: 1.1, letterSpacing: "-0.02em", maxWidth: 900 }}>{title}</div>
          {score && (
            <div style={{ display: "flex", alignItems: "baseline", gap: 24, marginTop: 36 }}>
              <div style={{ display: "flex", fontFamily: "Syne", fontSize: 190, lineHeight: 1, letterSpacing: "-0.04em", color: accent }}>{`${score.right}/${score.of}`}</div>
              <div style={{ display: "flex", fontSize: 40, color: "#e9f0e4", maxWidth: 300, lineHeight: 1.15 }}>{scoreWords(score)}</div>
            </div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex", alignSelf: "flex-start", background: accent, color: "#0f1d18", padding: "14px 30px", fontSize: 34, borderRadius: 999 }}>Watch the reel</div>
          <div style={{ display: "flex", fontSize: 30, color: "#8ea595" }}>{link}</div>
        </div>
      </div>
    </div>
  );
}
